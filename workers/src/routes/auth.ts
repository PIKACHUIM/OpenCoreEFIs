import { Hono } from "hono";
import type { Bindings } from "..";
import { createSession, destroySession, getTokenFromCookie } from "../middleware/auth";
import { getUserByEmail, createUser, setUserVerified } from "../db/queries";
import { hashPassword, verifyPassword } from "../utils/crypto";
import { ok, error, unauthorized } from "../utils/response";
import { sendWelcomeEmail, sendVerificationCode } from "../services/email";

const app = new Hono<{ Bindings: Bindings }>();

// ── Turnstile helper ──
// 当 TURNSTILE_SITE_KEY 已配置时强制要求验证，不存在时静默跳过
function requireTurnstile(bindings: Bindings): boolean {
  return !!bindings.TURNSTILE_SITE_KEY; // 只要配了 site key 就强制需要验证
}
async function verifyTurnstile(bindings: Bindings, token: string | undefined): Promise<{ ok: boolean; error?: string }> {
  if (!requireTurnstile(bindings)) return { ok: true }; // 未配置，不需要验证
  if (!bindings.TURNSTILE_SECRET_KEY) return { ok: false, error: "Server misconfigured: TURNSTILE_SECRET_KEY is missing" };
  if (!token) return { ok: false, error: "Turnstile verification required" };
  try {
    const fd = new FormData(); fd.append("secret", bindings.TURNSTILE_SECRET_KEY); fd.append("response", token);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: fd });
    const data = await res.json() as { success: boolean };
    return { ok: data.success, error: data.success ? undefined : "Turnstile verification failed" };
  } catch { return { ok: false, error: "Turnstile verification error" }; }
}

// ── Admin auto-create ──
async function ensureAdmin(bindings: Bindings) {
  const adminEmail = bindings.ADMIN_EMAIL?.toLowerCase().trim();
  const adminPassword = bindings.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) return;
  const existing = await getUserByEmail(bindings.DB, adminEmail);
  if (existing) return;
  const hash = await hashPassword(adminPassword);
  await createUser(bindings.DB, adminEmail, hash, "admin");
  await setUserVerified(bindings.DB, adminEmail);
}

// ── Verification code helpers ──
function genCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function storeCode(kv: KVNamespace, email: string, code: string): Promise<void> {
  await kv.put(`verify:${email.toLowerCase().trim()}`, code, { expirationTtl: 600 }); // 10min
}

async function checkCode(kv: KVNamespace, email: string, code: string): Promise<boolean> {
  const stored = await kv.get(`verify:${email.toLowerCase().trim()}`);
  return stored === code;
}

async function deleteCode(kv: KVNamespace, email: string): Promise<void> {
  await kv.delete(`verify:${email.toLowerCase().trim()}`);
}

// ── POST /api/auth/register ──
app.post("/register", async (c) => {
  const allowRegistration = c.env.ALLOW_REGISTRATION === "true";
  if (!allowRegistration) return error(c, "Registration is currently disabled", 403);

  const body = await c.req.json<{ email: string; password: string; turnstileToken?: string }>();
  const { email, password, turnstileToken } = body;
  if (!email || !password) return error(c, "Email and password are required");
  if (password.length < 6) return error(c, "Password must be at least 6 characters");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return error(c, "Invalid email format");

  const turnstile = await verifyTurnstile(c.env, turnstileToken);
  if (!turnstile.ok) return error(c, turnstile.error || "Turnstile verification failed", 400);

  const normalizedEmail = email.toLowerCase().trim();
  const existing = await getUserByEmail(c.env.DB, normalizedEmail);
  if (existing) return error(c, "Email already registered", 409);

  const passwordHash = await hashPassword(password);
  await createUser(c.env.DB, normalizedEmail, passwordHash);

  // Generate & send verification code
  const code = genCode();
  await storeCode(c.env.KV, normalizedEmail, code);
  c.executionCtx?.waitUntil(
    sendVerificationCode(c.env, normalizedEmail, code).catch(e => console.error("Code send failed:", e))
  );

  return ok(c, { message: "Registration successful. Please check your email for the verification code.", email: normalizedEmail }, 201);
});

// ── POST /api/auth/verify-email ──
app.post("/verify-email", async (c) => {
  const body = await c.req.json<{ email: string; code: string }>();
  const { email, code } = body;
  if (!email || !code) return error(c, "Email and code are required");

  const normalizedEmail = email.toLowerCase().trim();
  const user = await getUserByEmail(c.env.DB, normalizedEmail);
  if (!user) return error(c, "User not found", 404);
  if (user.email_verified) return error(c, "Already verified");

  const valid = await checkCode(c.env.KV, normalizedEmail, code);
  if (!valid) return error(c, "Invalid or expired verification code");

  await setUserVerified(c.env.DB, normalizedEmail);
  await deleteCode(c.env.KV, normalizedEmail);

  // Send welcome email (non-blocking)
  c.executionCtx?.waitUntil(
    sendWelcomeEmail(c.env, normalizedEmail).catch(e => console.error("Welcome email failed:", e))
  );

  return ok(c, { message: "Email verified successfully. You can now log in." });
});

// ── POST /api/auth/resend-code ──
app.post("/resend-code", async (c) => {
  const body = await c.req.json<{ email: string }>();
  const email = body.email?.toLowerCase().trim();
  if (!email) return error(c, "Email is required");

  const user = await getUserByEmail(c.env.DB, email);
  if (!user) return error(c, "User not found", 404);
  if (user.email_verified) return error(c, "Already verified");

  const code = genCode();
  await storeCode(c.env.KV, email, code);
  c.executionCtx?.waitUntil(
    sendVerificationCode(c.env, email, code).catch(e => console.error("Resend failed:", e))
  );

  return ok(c, { message: "Verification code resent. Please check your email." });
});

// ── POST /api/auth/login ──
app.post("/login", async (c) => {
  const body = await c.req.json<{ email: string; password: string; turnstileToken?: string }>();
  const { email, password, turnstileToken } = body;
  if (!email || !password) return error(c, "Email and password are required");

  const turnstile = await verifyTurnstile(c.env, turnstileToken);
  if (!turnstile.ok) return error(c, turnstile.error || "Turnstile verification failed", 400);

  await ensureAdmin(c.env);

  const normalizedEmail = email.toLowerCase().trim();
  const user = await getUserByEmail(c.env.DB, normalizedEmail);
  if (!user) return unauthorized(c, "Invalid email or password");

  const valid = await verifyPassword(password, user.password_hash!);
  if (!valid) return unauthorized(c, "Invalid email or password");

  // Block unverified users from logging in
  if (!user.email_verified && user.role !== "admin") {
    return error(c, "Email not verified. Please check your inbox or resend the code.", 403);
  }

  const token = await createSession(c.env, { id: user.id, email: user.email, role: user.role });
  c.header("Set-Cookie", `session_token=${token}; HttpOnly; Path=/; Max-Age=86400; SameSite=Lax`);
  return ok(c, { user: { id: user.id, email: user.email, role: user.role }, token });
});

// ── GET /api/auth/turnstile-key ──
app.get("/turnstile-key", (c) => {
  return ok(c, { siteKey: c.env.TURNSTILE_SITE_KEY || "" });
});

// ── GET /api/auth/me ──
app.get("/me", async (c) => {
  const token = getTokenFromCookie(c);
  if (!token) return ok(c, null);
  const sessionData = await c.env.KV.get(`session:${token}`);
  if (!sessionData) return ok(c, null);
  return ok(c, JSON.parse(sessionData));
});

// ── POST /api/auth/logout ──
app.post("/logout", async (c) => {
  const token = getTokenFromCookie(c);
  if (token) await destroySession(c.env, token);
  c.header("Set-Cookie", "session_token=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax");
  return ok(c, { message: "Logged out" });
});

export { app as authRoutes };
