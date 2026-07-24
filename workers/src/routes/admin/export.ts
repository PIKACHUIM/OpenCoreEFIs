import { Hono } from "hono";
import type { Bindings } from "../..";
import { error } from "../../utils/response";

const app = new Hono<{ Bindings: Bindings }>();

// POST /api/admin/export — 导出，支持原始层级格式
app.post("/", async (c) => {
  const body = await c.req.json<{ tables?: string[]; format?: "flat" | "original" }>();
  const tables = body.tables || ["users", "igpu_configs", "mb_configs", "submissions"];
  const fmt = body.format || "original";

  const exportData: Record<string, unknown> = {};

  for (const table of tables) {
    if (table === "users") {
      const { results } = await c.env.DB.prepare("SELECT id, email, role, email_verified, created_at, updated_at FROM users").all();
      exportData[table] = results;
    } else if (table === "submissions") {
      const { results } = await c.env.DB.prepare("SELECT * FROM submissions").all();
      exportData[table] = results;
    } else if (table === "hardware_presets") {
      const { results } = await c.env.DB.prepare("SELECT * FROM hardware_presets").all();
      exportData[table] = results;
    } else if (table === "mb_configs") {
      if (fmt === "flat") {
        const { results } = await c.env.DB.prepare("SELECT * FROM mb_configs").all();
        exportData[table] = results;
      } else {
        exportData.mbconfs = await exportMbConfigsOriginal(c.env.DB);
      }
    } else if (table === "igpu_configs") {
      if (fmt === "flat") {
        const { results } = await c.env.DB.prepare("SELECT * FROM igpu_configs").all();
        exportData[table] = results;
      } else {
        exportData.iigpufb = await exportIgpuConfigsOriginal(c.env.DB);
      }
    }
  }

  const json = JSON.stringify(exportData, null, 2);
  return new Response(json, {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="hackintosh-export-${Date.now()}.json"`,
    },
  });
});

// 重建 mbconfs.json 层级: Generation → Vendor → VendorCode → BoardModel → ConfigData
async function exportMbConfigsOriginal(db: D1Database): Promise<Record<string, unknown>> {
  const { results } = await db.prepare("SELECT * FROM mb_configs ORDER BY platform, generation, vendor, vendor_code, board_model").all<{
    platform: string; generation: string; vendor: string; vendor_code: string;
    chipset: string; board_model: string; config_data: string;
  }>();
  const tree: Record<string, Record<string, Record<string, Record<string, unknown>>>> = {};
  for (const row of results) {
    const gen = row.generation || row.platform;
    const vendor = row.vendor;
    const code = row.vendor_code || "General";
    const model = row.board_model;
    let config: unknown;
    try { config = JSON.parse(row.config_data); } catch { config = row.config_data; }
    if (!tree[gen]) tree[gen] = {};
    if (!tree[gen][vendor]) tree[gen][vendor] = {};
    if (!tree[gen][vendor][code]) tree[gen][vendor][code] = {};
    tree[gen][vendor][code][model] = config;
  }
  return tree as Record<string, unknown>;
}

// 重建 iigpufb.json 层级: Generation → CPU Model → Properties
async function exportIgpuConfigsOriginal(db: D1Database): Promise<Record<string, unknown>> {
  const { results } = await db.prepare("SELECT * FROM igpu_configs ORDER BY generation, cpu_model").all<{
    generation: string; cpu_model: string; igpu: string;
    platform_id: string; device_id: string; model: string;
    device_properties: string; _note: string; _source: string;
  }>();
  const tree: Record<string, Record<string, Record<string, unknown>>> = {};
  for (const row of results) {
    const gen = row.generation;
    const cpu = row.cpu_model;
    let props: Record<string, unknown>;
    try { props = JSON.parse(row.device_properties || "{}"); } catch { props = {}; }
    // Flatten key fields
    const entry: Record<string, unknown> = {
      "AAPL,ig-platform-id": row.platform_id,
      "device-id": row.device_id,
      igpu: row.igpu,
      model: row.model,
      ...props,
    };
    if (row._note) entry._note = row._note;
    if (row._source && row._source !== "canonical") entry._source = row._source;
    if (!tree[gen]) tree[gen] = {};
    tree[gen][cpu] = entry;
  }
  return tree as Record<string, unknown>;
}

export { app as adminExportRoutes };
