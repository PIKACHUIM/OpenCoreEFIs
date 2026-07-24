import { Hono } from "hono";
import type { Bindings } from "../../";
import { listAllSubmissions, updateSubmissionStatus, deleteSubmission } from "../../db/queries";
import { ok, notFound } from "../../utils/response";
import type { SessionUser } from "../../middleware/auth";

const app = new Hono<{ Bindings: Bindings; Variables: { user?: SessionUser } }>();

// GET /api/admin/submissions — list all with filter
app.get("/", async (c) => {
  const status = c.req.query("status");
  const page = parseInt(c.req.query("page") || "1");
  const pageSize = parseInt(c.req.query("pageSize") || "20");
  const result = await listAllSubmissions(c.env.DB, status || undefined, page, pageSize);
  return ok(c, result);
});

// PUT /api/admin/submissions/:id/approve
app.put("/:id/approve", async (c) => {
  const id = c.req.param("id");
  const user = c.get("user")!;
  await updateSubmissionStatus(c.env.DB, id, "approved", user.id);
  return ok(c, { message: "Submission approved" });
});

// PUT /api/admin/submissions/:id/reject
app.put("/:id/reject", async (c) => {
  const id = c.req.param("id");
  const user = c.get("user")!;
  await updateSubmissionStatus(c.env.DB, id, "rejected", user.id);
  return ok(c, { message: "Submission rejected" });
});

// PUT /api/admin/submissions/:id/revert — 撤回审核状态为 pending
app.put("/:id/revert", async (c) => {
  const id = c.req.param("id");
  await updateSubmissionStatus(c.env.DB, id, "pending", null!);
  return ok(c, { message: "Submission reverted to pending" });
});

// GET /api/admin/submissions/:id — detail
app.get("/:id", async (c) => {
  const id = c.req.param("id");
  const sub = await c.env.DB.prepare("SELECT * FROM submissions WHERE id = ?").bind(id).first();
  if (!sub) return notFound(c, "Submission not found");
  return ok(c, sub);
});

// DELETE /api/admin/submissions/:id
app.delete("/:id", async (c) => {
  const id = c.req.param("id");
  await deleteSubmission(c.env.DB, id);
  return ok(c, { message: "Submission deleted" });
});

export { app as adminSubmissionRoutes };
