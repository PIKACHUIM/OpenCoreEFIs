import { Hono } from "hono";
import type { Bindings } from "..";
import { listMbConfigs, getMbConfigById } from "../db/queries";
import { ok, notFound } from "../utils/response";

const app = new Hono<{ Bindings: Bindings }>();

// GET /api/motherboards — list/search
app.get("/", async (c) => {
  const platform = c.req.query("platform");
  const vendor = c.req.query("vendor");
  const chipset = c.req.query("chipset");
  const page = parseInt(c.req.query("page") || "1");
  const pageSize = parseInt(c.req.query("pageSize") || "50");
  const results = await listMbConfigs(c.env.DB, platform || undefined, vendor || undefined, chipset || undefined, page, pageSize);
  return ok(c, results);
});

// GET /api/motherboards/:id
app.get("/:id", async (c) => {
  const id = parseInt(c.req.param("id"));
  if (isNaN(id)) return notFound(c, "Invalid ID");
  const config = await getMbConfigById(c.env.DB, id);
  if (!config) return notFound(c, "Motherboard config not found");
  return ok(c, config);
});

// GET /api/motherboards/distinct/:field?platform=X&vendor=Y — cascading filter options
app.get("/distinct/:field", async (c) => {
  const field = c.req.param("field");
  const allowedFields = ["platform", "vendor", "chipset", "generation"];
  if (!allowedFields.includes(field)) return notFound(c, "Invalid field");

  const conditions: string[] = [];
  const params: string[] = [];
  // Allow filtering by parent fields for cascading
  const platform = c.req.query("platform");
  const vendor = c.req.query("vendor");
  if (platform && field !== "platform") { conditions.push("platform = ?"); params.push(platform); }
  if (vendor && field !== "vendor" && field !== "platform") { conditions.push("vendor = ?"); params.push(vendor); }
  const where = conditions.length ? " WHERE " + conditions.join(" AND ") : "";

  const { results } = await c.env.DB.prepare(
    `SELECT DISTINCT ${field} FROM mb_configs${where} ORDER BY ${field}`
  ).bind(...params).all<Record<string, string>>();
  return ok(c, results.map(r => r[field]).filter(Boolean));
});

export { app as motherboardRoutes };
