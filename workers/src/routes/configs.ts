import { Hono } from "hono";
import type { Bindings } from "..";
import { getSubmissionById } from "../db/queries";
import { ok, notFound } from "../utils/response";
import { matchConfig } from "../services/matcher";
import { generatePlistXml } from "../services/plist";

const app = new Hono<{ Bindings: Bindings }>();

// POST /api/configs/query — 根据硬件选择匹配配置
app.post("/query", async (c) => {
  const body = await c.req.json<{
    platform?: string; vendor?: string; chipset?: string;
    boardModel?: string; cpu?: string; igpu?: string; dgpu?: string;
    audio?: string; disk?: string; osVersion?: string; specialDevices?: string[];
  }>();

  const results = await matchConfig(c.env.DB, body);
  return ok(c, { matches: results });
});

// GET /api/configs/search — 搜索主板配置（mb_configs 表）
app.get("/search", async (c) => {
  const platform = c.req.query("platform");
  const vendor = c.req.query("vendor");
  const chipset = c.req.query("chipset");
  const q = c.req.query("q");
  const page = parseInt(c.req.query("page") || "1");
  const pageSize = parseInt(c.req.query("pageSize") || "20");

  // Query from mb_configs (pre-seeded data)
  const conditions: string[] = [];
  const params: (string | number)[] = [];
  if (platform) { conditions.push("platform = ?"); params.push(platform); }
  if (vendor) { conditions.push("vendor = ?"); params.push(vendor); }
  if (chipset) { conditions.push("chipset = ?"); params.push(chipset); }
  if (q) {
    const kw = `%${q}%`;
    conditions.push("(platform LIKE ? OR vendor LIKE ? OR vendor_code LIKE ? OR chipset LIKE ? OR board_model LIKE ? OR generation LIKE ?)");
    params.push(kw, kw, kw, kw, kw, kw);
  }
  const whereClause = conditions.length ? " WHERE " + conditions.join(" AND ") : "";

  const { DB } = c.env;

  // Get total count
  const { total } = await DB.prepare(
    `SELECT COUNT(*) as total FROM mb_configs${whereClause}`
  ).bind(...params).first<{ total: number }>() || { total: 0 };

  // Get items
  params.push(pageSize, (page - 1) * pageSize);
  const { results: items } = await DB.prepare(
    `SELECT id, platform, generation, vendor, vendor_code, chipset, board_model FROM mb_configs${whereClause} ORDER BY platform, vendor, chipset, board_model LIMIT ? OFFSET ?`
  ).bind(...params).all();

  return ok(c, { items, total, page, pageSize });
});

// GET /api/configs/:id — 配置详情
app.get("/:id", async (c) => {
  const id = c.req.param("id");
  const sub = await getSubmissionById(c.env.DB, id);
  if (!sub || sub.status !== "approved") return notFound(c, "Config not found");
  return ok(c, sub);
});

// POST /api/configs/plist/generate — 生成 plist
app.post("/plist/generate", async (c) => {
  const body = await c.req.json<{ mbConfigId?: number }>();
  if (body.mbConfigId) {
    const { getMbConfigById } = await import("../db/queries");
    const config = await getMbConfigById(c.env.DB, body.mbConfigId);
    if (!config) return notFound(c, "Motherboard config not found");
    const configData = JSON.parse(config.config_data as string);
    const plistXml = generatePlistXml(configData);
    return ok(c, { plist: plistXml, filename: `${config.platform}-${config.vendor}-${config.chipset}-${config.board_model}.plist` });
  }
  return ok(c, { plist: "", filename: "" });
});

// GET /api/configs/plist/:id — 下载 plist
app.get("/plist/:id", async (c) => {
  const id = c.req.param("id");
  if (id === "download") {
    const configId = parseInt(c.req.query("mbConfigId") || "0");
    if (!configId) return notFound(c, "mbConfigId required");
    const { getMbConfigById } = await import("../db/queries");
    const config = await getMbConfigById(c.env.DB, configId);
    if (!config) return notFound(c, "Config not found");
    const configData = JSON.parse(config.config_data as string);
    const plistXml = generatePlistXml(configData);
    const filename = `${config.platform}-${config.vendor}-${config.chipset}-${config.board_model}.plist`;
    return new Response(plistXml, {
      headers: {
        "Content-Type": "application/x-plist",
        "Content-Disposition": `attachment; filename="${encodeURIComponent(filename)}"`,
      },
    });
  }
  const sub = await getSubmissionById(c.env.DB, id);
  if (!sub) return notFound(c, "Config not found");
  return new Response("", { status: 501 });
});

export { app as configRoutes };
