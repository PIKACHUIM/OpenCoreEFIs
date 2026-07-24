import { Hono } from "hono";
import type { Bindings } from "..";
import { listHardwarePresets } from "../db/queries";
import { ok } from "../utils/response";

const app = new Hono<{ Bindings: Bindings }>();

// GET /api/hardware/presets — all presets
app.get("/presets", async (c) => {
  const category = c.req.query("category");
  const presets = await listHardwarePresets(c.env.DB, category || undefined);
  // Group by category
  const grouped: Record<string, { value: string; display_name: string }[]> = {};
  for (const p of presets) {
    if (!grouped[p.category]) grouped[p.category] = [];
    grouped[p.category].push({ value: p.value, display_name: p.display_name });
  }
  return ok(c, grouped);
});

// GET /api/hardware/cascade — 级联选项（从 mb_configs / igpu_configs 表动态生成）
app.get("/cascade", async (c) => {
  // 返回平台 → 厂商 → 芯片组 的级联结构
  const { results } = await c.env.DB.prepare(
    "SELECT DISTINCT platform, vendor, chipset FROM mb_configs ORDER BY platform, vendor, chipset"
  ).all<{ platform: string; vendor: string; chipset: string }>();

  const hierarchy: Record<string, Record<string, string[]>> = {};
  for (const row of results) {
    if (!hierarchy[row.platform]) hierarchy[row.platform] = {};
    if (!hierarchy[row.platform][row.vendor]) hierarchy[row.platform][row.vendor] = [];
    if (!hierarchy[row.platform][row.vendor].includes(row.chipset)) {
      hierarchy[row.platform][row.vendor].push(row.chipset);
    }
  }

  // iGPU generations
  const { results: igpuGens } = await c.env.DB.prepare(
    "SELECT DISTINCT generation FROM igpu_configs ORDER BY generation"
  ).all<{ generation: string }>();

  return ok(c, {
    hierarchy,
    igpuGenerations: igpuGens.map(r => r.generation),
  });
});

export { app as hardwareRoutes };
