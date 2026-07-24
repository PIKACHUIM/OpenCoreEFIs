import { Hono } from "hono";
import type { Bindings } from "../..";
import { getIgpuConfigById, createIgpuConfig, updateIgpuConfig, deleteIgpuConfig } from "../../db/queries";
import { ok, notFound } from "../../utils/response";

const app = new Hono<{ Bindings: Bindings }>();

// GET /api/admin/igpu-configs — 带分页和总数
app.get("/", async (c) => {
  const generation = c.req.query("generation");
  const igpu = c.req.query("igpu");
  const page = parseInt(c.req.query("page") || "1");
  const pageSize = parseInt(c.req.query("pageSize") || "35");

  const conditions: string[] = [];
  const params: (string | number)[] = [];
  if (generation) { conditions.push("generation LIKE ?"); params.push(`%${generation}%`); }
  if (igpu) { conditions.push("igpu LIKE ?"); params.push(`%${igpu}%`); }
  const whereClause = conditions.length ? " WHERE " + conditions.join(" AND ") : "";

  // Total
  const { total } = await c.env.DB.prepare(
    `SELECT COUNT(*) as total FROM igpu_configs${whereClause}`
  ).bind(...params).first<{ total: number }>() || { total: 0 };

  // Items
  params.push(pageSize, (page - 1) * pageSize);
  const { results: items } = await c.env.DB.prepare(
    `SELECT * FROM igpu_configs${whereClause} ORDER BY id LIMIT ? OFFSET ?`
  ).bind(...params).all();

  return ok(c, { items, total, page, pageSize });
});

// GET /api/admin/igpu-configs/:id
app.get("/:id", async (c) => {
  const id = parseInt(c.req.param("id"));
  if (isNaN(id)) return notFound(c, "Invalid ID");
  const config = await getIgpuConfigById(c.env.DB, id);
  if (!config) return notFound(c, "Not found");
  return ok(c, config);
});

// POST /api/admin/igpu-configs
app.post("/", async (c) => {
  const body = await c.req.json();
  await createIgpuConfig(c.env.DB, body);
  return ok(c, { message: "Created" }, 201);
});

// PUT /api/admin/igpu-configs/:id
app.put("/:id", async (c) => {
  const id = parseInt(c.req.param("id"));
  if (isNaN(id)) return notFound(c, "Invalid ID");
  const body = await c.req.json();
  await updateIgpuConfig(c.env.DB, id, body);
  return ok(c, { message: "Updated" });
});

// DELETE /api/admin/igpu-configs/:id
app.delete("/:id", async (c) => {
  const id = parseInt(c.req.param("id"));
  if (isNaN(id)) return notFound(c, "Invalid ID");
  await deleteIgpuConfig(c.env.DB, id);
  return ok(c, { message: "Deleted" });
});

export { app as adminIgpuConfigRoutes };
