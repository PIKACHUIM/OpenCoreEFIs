/**
 * 管理员中间件 — 校验用户 role === 'admin'
 */
import type { Context, Next } from "hono";
import type { AuthContext } from "./auth";
import { forbidden } from "../utils/response";

export async function adminMiddleware(c: Context<AuthContext>, next: Next) {
  const user = c.get("user");
  if (!user || user.role !== "admin") {
    return forbidden(c, "Admin access required");
  }
  await next();
}
