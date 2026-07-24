import { Hono } from "hono";
import type { Bindings } from "../..";
import { getMbConfigById, createMbConfig, updateMbConfig, deleteMbConfig } from "../../db/queries";
import { ok, notFound } from "../../utils/response";

const app = new Hono<{ Bindings: Bindings }>();

// GET /api/admin/mb-configs — 带分页和总数
app.get("/", async (c) => {
  const platform = c.req.query("platform");
  const vendor = c.req.query("vendor");
  const chipset = c.req.query("chipset");
  const page = parseInt(c.req.query("page") || "1");
  const pageSize = parseInt(c.req.query("pageSize") || "35");

  const conditions: string[] = [];
  const params: (string | number)[] = [];
  if (platform) { conditions.push("platform = ?"); params.push(platform); }
  if (vendor) { conditions.push("vendor = ?"); params.push(vendor); }
  if (chipset) { conditions.push("chipset = ?"); params.push(chipset); }
  const whereClause = conditions.length ? " WHERE " + conditions.join(" AND ") : "";

  // Total
  const { total } = await c.env.DB.prepare(
    `SELECT COUNT(*) as total FROM mb_configs${whereClause}`
  ).bind(...params).first<{ total: number }>() || { total: 0 };

  // Items
  params.push(pageSize, (page - 1) * pageSize);
  const { results: items } = await c.env.DB.prepare(
    `SELECT id, platform, vendor, vendor_code, chipset, board_model, generation FROM mb_configs${whereClause} ORDER BY id LIMIT ? OFFSET ?`
  ).bind(...params).all();

  return ok(c, { items, total, page, pageSize });
});

// GET /api/admin/mb-configs/:id
app.get("/:id", async (c) => {
  const id = parseInt(c.req.param("id"));
  if (isNaN(id)) return notFound(c, "Invalid ID");
  const config = await getMbConfigById(c.env.DB, id);
  if (!config) return notFound(c, "Not found");
  return ok(c, config);
});

// POST /api/admin/mb-configs
app.post("/", async (c) => {
  const body = await c.req.json();
  await createMbConfig(c.env.DB, body);
  return ok(c, { message: "Created" }, 201);
});

// PUT /api/admin/mb-configs/:id
app.put("/:id", async (c) => {
  const id = parseInt(c.req.param("id"));
  if (isNaN(id)) return notFound(c, "Invalid ID");
  const body = await c.req.json();
  await updateMbConfig(c.env.DB, id, body);
  return ok(c, { message: "Updated" });
});

// DELETE /api/admin/mb-configs/:id
app.delete("/:id", async (c) => {
  const id = parseInt(c.req.param("id"));
  if (isNaN(id)) return notFound(c, "Invalid ID");
  await deleteMbConfig(c.env.DB, id);
  return ok(c, { message: "Deleted" });
});

export { app as adminMbConfigRoutes };
