import { Hono } from "hono";
import { cors } from "hono/cors";

// Route imports
import { authRoutes } from "./routes/auth";
import { configRoutes } from "./routes/configs";
import { igpuRoutes } from "./routes/igpu";
import { motherboardRoutes } from "./routes/motherboards";
import { hardwareRoutes } from "./routes/hardware";
import { submissionRoutes } from "./routes/submissions";
import { adminRoutes } from "./routes/admin/index";

export type Bindings = {
  DB: D1Database;
  R2: R2Bucket;
  KV: KVNamespace;
  SITE_TITLE: string;
  GITHUB_URL: string;
  ALLOW_REGISTRATION: string;
  ADMIN_EMAIL: string;
  ADMIN_PASSWORD: string;
  TURNSTILE_SITE_KEY: string;
  TURNSTILE_SECRET_KEY: string;
  RESEND_API_KEY: string;
  RESEND_FROM: string;
};

const app = new Hono<{ Bindings: Bindings }>();

// CORS
app.use(
  "/api/*",
  cors({
    origin: (origin) => origin,
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
    credentials: true,
    maxAge: 86400,
  })
);

// ── API Routes ──
app.route("/api/auth", authRoutes);
app.route("/api/configs", configRoutes);
app.route("/api/igpu", igpuRoutes);
app.route("/api/motherboards", motherboardRoutes);
app.route("/api/hardware", hardwareRoutes);
app.route("/api/submissions", submissionRoutes);
app.route("/api/admin", adminRoutes);

// Health check
app.get("/api/health", (c) => c.json({ success: true, data: { status: "ok" } }));

export default app;
