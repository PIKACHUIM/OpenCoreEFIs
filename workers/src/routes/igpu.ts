import { Hono } from "hono";
import type { Bindings } from "..";
import { getIgpuConfigById } from "../db/queries";
import { ok, notFound } from "../utils/response";

const app = new Hono<{ Bindings: Bindings }>();

// GET /api/igpu — list/search with pagination
app.get("/", async (c) => {
  const generation = c.req.query("generation");
  const cpu = c.req.query("cpu");
  const igpu = c.req.query("igpu");
  const q = c.req.query("q");
  const page = parseInt(c.req.query("page") || "1");
  const pageSize = parseInt(c.req.query("pageSize") || "50");

  const conditions: string[] = [];
  const params: (string | number)[] = [];
  if (generation) { conditions.push("generation LIKE ?"); params.push(`%${generation}%`); }
  if (cpu) { conditions.push("cpu_model LIKE ?"); params.push(`%${cpu}%`); }
  if (igpu) { conditions.push("igpu LIKE ?"); params.push(`%${igpu}%`); }
  if (q) {
    const kw = `%${q}%`;
    conditions.push("(generation LIKE ? OR cpu_model LIKE ? OR igpu LIKE ? OR platform_id LIKE ? OR device_id LIKE ? OR model LIKE ?)");
    params.push(kw, kw, kw, kw, kw, kw);
  }
  const where = conditions.length ? " WHERE " + conditions.join(" AND ") : "";

  const { total } = await c.env.DB.prepare(`SELECT COUNT(*) as total FROM igpu_configs${where}`)
    .bind(...params).first<{ total: number }>() || { total: 0 };

  params.push(pageSize, (page - 1) * pageSize);
  const { results: items } = await c.env.DB.prepare(
    `SELECT * FROM igpu_configs${where} ORDER BY generation, cpu_model LIMIT ? OFFSET ?`
  ).bind(...params).all();

  return ok(c, { items, total, page, pageSize });
});

// GET /api/igpu/:id — return ALL fields including device_properties
app.get("/:id", async (c) => {
  const id = parseInt(c.req.param("id"));
  if (isNaN(id)) return notFound(c, "Invalid ID");
  const { results } = await c.env.DB.prepare("SELECT * FROM igpu_configs WHERE id = ?").bind(id).all();
  const config = results?.[0];
  if (!config) return notFound(c, "iGPU config not found");
  return ok(c, config);
});

// GET /api/igpu/generations — list distinct generations
app.get("/generations", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT DISTINCT generation FROM igpu_configs ORDER BY generation"
  ).all<{ generation: string }>();
  return ok(c, results.map(r => r.generation));
});

// GET /api/igpu/:id
app.get("/:id", async (c) => {
  const id = parseInt(c.req.param("id"));
  if (isNaN(id)) return notFound(c, "Invalid ID");
  const config = await getIgpuConfigById(c.env.DB, id);
  if (!config) return notFound(c, "iGPU config not found");
  return ok(c, config);
});

export { app as igpuRoutes };
