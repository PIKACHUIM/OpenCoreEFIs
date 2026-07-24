import type { MbConfig } from "../types";

/**
 * 配置匹配服务 — 加权匹配最接近的主板配置
 * 匹配策略（优先级从高到低）:
 *   1. platform 完全匹配  (+4)
 *   2. vendor 完全匹配    (+3)
 *   3. chipset 完全匹配   (+2)
 *   4. board_model 模糊匹配 (+2)
 *   5. generation 包含 CPU代号 (+1)
 */
export async function matchConfig(
  db: D1Database,
  selection: {
    platform?: string; vendor?: string; chipset?: string;
    boardModel?: string; cpu?: string; igpu?: string; dgpu?: string;
    audio?: string; disk?: string; osVersion?: string; specialDevices?: string[];
  }
): Promise<MbConfig[]> {
  // Fetch all mb_configs — filter by platform (skip __all__/__unknown__)
  let query = "SELECT * FROM mb_configs";
  const params: string[] = [];
  if (selection.platform && selection.platform !== "__all__" && selection.platform !== "__unknown__") {
    query += " WHERE platform = ?";
    params.push(selection.platform);
  }
  query += " LIMIT 500"; // Limit to avoid loading 10k rows into memory

  const { results } = await db.prepare(query).bind(...params).all<MbConfig>();
  if (!results.length) return [];

  const scored = results.map((config) => {
    let score = 0;

    if (selection.platform && config.platform.toLowerCase() === selection.platform.toLowerCase()) {
      score += 4;
    }
    if (selection.vendor && config.vendor.toLowerCase() === selection.vendor.toLowerCase()) {
      score += 3;
    }
    if (selection.chipset && config.chipset.toLowerCase().includes(selection.chipset.toLowerCase())) {
      score += 2;
    }
    if (selection.boardModel) {
      const model = config.board_model?.toLowerCase() || "";
      const target = selection.boardModel.toLowerCase();
      // Board model matching — exact or partial
      if (model === target) score += 2;
      else if (model.includes(target) || target.includes(model)) score += 1;
    }
    // CPU generation matching
    if (selection.cpu && config.generation?.toLowerCase().includes(
      extractGeneration(selection.cpu).toLowerCase()
    )) {
      score += 1;
    }

    return { config, score };
  });

  // Sort by score descending, take top 20
  scored.sort((a, b) => b.score - a.score);
  return scored.filter(s => s.score > 0).slice(0, 20).map(s => s.config);
}

function extractGeneration(cpu: string): string {
  // i9-10900K → "10th" or "Comet Lake"
  const match = cpu.match(/i\d+-(\d)\d{3}/);
  if (match) {
    const gen = parseInt(match[1]);
    const genMap: Record<number, string> = {
      2: "Sandy Bridge", 3: "Ivy Bridge", 4: "Haswell",
      5: "Broadwell", 6: "Skylake", 7: "Kaby Lake",
      8: "Coffee Lake", 9: "Coffee Lake", 10: "Comet Lake",
      11: "Rocket Lake", 12: "Alder Lake", 13: "Raptor Lake", 14: "Meteor Lake",
    };
    return genMap[gen] || `Gen${gen}`;
  }
  // Ryzen R5-5600X → "Zen3"
  if (cpu.toLowerCase().includes("ryzen")) {
    const ryzenMatch = cpu.match(/R\d+-(\d)(\d{3})/);
    if (ryzenMatch) {
      const series = parseInt(ryzenMatch[1]);
      const zenMap: Record<number, string> = {
        1: "Zen1", 2: "Zen+", 3: "Zen2", 5: "Zen3", 7: "Zen4", 9: "Zen5",
      };
      return zenMap[series] || `Zen${series}`;
    }
  }
  return "";
}
