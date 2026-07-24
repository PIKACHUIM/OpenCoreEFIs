import { Hono } from "hono";
import type { Bindings } from "../../";
import { authMiddleware } from "../../middleware/auth";
import { adminMiddleware } from "../../middleware/admin";
import type { SessionUser } from "../../middleware/auth";
import { getStats } from "../../db/queries";
import { ok } from "../../utils/response";

const app = new Hono<{ Bindings: Bindings; Variables: { user?: SessionUser } }>();

// All admin routes require auth + admin middleware
app.use("/*", authMiddleware, adminMiddleware);

// Import sub-routers
import { adminSubmissionRoutes } from "./submissions";
import { adminUserRoutes } from "./users";
import { adminMbConfigRoutes } from "./mb-configs";
import { adminIgpuConfigRoutes } from "./igpu-configs";
import { adminImportRoutes } from "./import";
import { adminExportRoutes } from "./export";

app.route("/submissions", adminSubmissionRoutes);
app.route("/users", adminUserRoutes);
app.route("/mb-configs", adminMbConfigRoutes);
app.route("/igpu-configs", adminIgpuConfigRoutes);
app.route("/import", adminImportRoutes);
app.route("/export", adminExportRoutes);

// GET /api/admin/stats
app.get("/stats", async (c) => {
  const stats = await getStats(c.env.DB);
  return ok(c, stats);
});

export { app as adminRoutes };
