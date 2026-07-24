import type { Context } from "hono";
import type { ApiResponse } from "../types";

export function ok<T>(c: Context, data: T, status = 200): Response {
  return c.json({ success: true, data } satisfies ApiResponse<T>, status as 200);
}

export function created<T>(c: Context, data: T): Response {
  return ok(c, data, 201);
}

export function error(c: Context, message: string, status = 400): Response {
  return c.json({ success: false, error: message } satisfies ApiResponse, status as 200);
}

export function unauthorized(c: Context, message = "Unauthorized"): Response {
  return error(c, message, 401);
}

export function forbidden(c: Context, message = "Forbidden"): Response {
  return error(c, message, 403);
}

export function notFound(c: Context, message = "Not Found"): Response {
  return error(c, message, 404);
}
