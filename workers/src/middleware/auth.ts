/**
 * Session 认证中间件 — Cookie-based KV Session
 */
import type { Context, Next } from "hono";
import type { Bindings } from "..";
import { unauthorized } from "../utils/response";

export interface SessionUser {
  id: string;
  email: string;
  role: "admin" | "user";
}

// 注入到 Context
export type AuthContext = {
  Variables: {
    user?: SessionUser;
  };
};

export async function authMiddleware(c: Context<{ Bindings: Bindings; Variables: { user?: SessionUser } }>, next: Next) {
  const token = getTokenFromCookie(c);
  if (!token) return unauthorized(c, "No session token");

  const sessionData = await c.env.KV.get(`session:${token}`);
  if (!sessionData) return unauthorized(c, "Session expired");

  const user: SessionUser = JSON.parse(sessionData);
  c.set("user", user);
  await next();
}

// 可选认证：有 session 就注入，没有继续（公开路由用）
export async function optionalAuth(c: Context<{ Bindings: Bindings; Variables: { user?: SessionUser } }>, next: Next) {
  const token = getTokenFromCookie(c);
  if (token) {
    const sessionData = await c.env.KV.get(`session:${token}`);
    if (sessionData) {
      c.set("user", JSON.parse(sessionData));
    }
  }
  await next();
}

export function getTokenFromCookie(c: Context): string | null {
  const header = c.req.header("Cookie");
  if (!header) return null;
  const match = header.match(/session_token=([^;]+)/);
  return match ? match[1] : null;
}

export async function createSession(
  env: Bindings,
  user: SessionUser
): Promise<string> {
  const token = crypto.randomUUID();
  await env.KV.put(
    `session:${token}`,
    JSON.stringify(user),
    { expirationTtl: 86400 }
  );
  return token;
}

export async function destroySession(env: Bindings, token: string): Promise<void> {
  await env.KV.delete(`session:${token}`);
}
