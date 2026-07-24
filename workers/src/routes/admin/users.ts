import { Hono } from "hono";
import type { Bindings } from "../../";
import { listUsers, updateUserRole, deleteUser } from "../../db/queries";
import { ok, error } from "../../utils/response";
import type { SessionUser } from "../../middleware/auth";

const app = new Hono<{ Bindings: Bindings; Variables: { user?: SessionUser } }>();

// GET /api/admin/users — list
app.get("/", async (c) => {
  const page = parseInt(c.req.query("page") || "1");
  const pageSize = parseInt(c.req.query("pageSize") || "20");
  const result = await listUsers(c.env.DB, page, pageSize);
  return ok(c, result);
});

// PUT /api/admin/users/:id/role — change role
app.put("/:id/role", async (c) => {
  const id = c.req.param("id");
  const body = await c.req.json<{ role: string }>();
  if (!["admin", "user"].includes(body.role)) return error(c, "Invalid role");
  await updateUserRole(c.env.DB, id, body.role as "admin" | "user");
  return ok(c, { message: "Role updated" });
});

// DELETE /api/admin/users/:id
app.delete("/:id", async (c) => {
  const id = c.req.param("id");
  const currentUser = c.get("user")!;
  if (id === currentUser.id) return error(c, "Cannot delete yourself");
  await deleteUser(c.env.DB, id);
  return ok(c, { message: "User deleted" });
});

export { app as adminUserRoutes };
