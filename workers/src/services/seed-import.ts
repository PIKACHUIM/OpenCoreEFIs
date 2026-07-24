import type { IgpuConfig, MbConfig } from "../types";

/**
 * 分批导入服务 — 从 JSON 数据分批写入 D1
 * 用于管理后台导入 / 重导入功能
 */

interface ImportResult {
  imported: number;
  skipped: number;
  errors: number;
  nextCursor: number | null;
  finished: boolean;
  total: number;
}

export async function importFromJsonBatch(
  db: D1Database,
  type: "igpu" | "mbconfig",
  data: unknown,
  cursor: number,
  batchSize: number
): Promise<ImportResult> {
  const result: ImportResult = {
    imported: 0,
    skipped: 0,
    errors: 0,
    nextCursor: null,
    finished: false,
    total: 0,
  };

  if (type === "igpu") {
    return importIgpuBatch(db, data as Record<string, Record<string, Record<string, unknown>>>, cursor, batchSize);
  } else {
    return importMbConfigBatch(db, data as Record<string, Record<string, Record<string, Record<string, unknown>>>>, cursor, batchSize);
  }
}

async function importIgpuBatch(
  db: D1Database,
  data: Record<string, Record<string, Record<string, unknown>>>,
  cursor: number,
  batchSize: number
): Promise<ImportResult> {
  let imported = 0;
  let count = 0;
  let globalIndex = 0;
  let finished = true;
  let nextCursor: number | null = null;

  for (const [generation, cpus] of Object.entries(data)) {
    for (const [cpuModel, props] of Object.entries(cpus)) {
      if (globalIndex < cursor) { globalIndex++; continue; }
      if (imported >= batchSize) { nextCursor = globalIndex; finished = false; break; }

      const igpu = (props.igpu as string) || "Unknown";
      const platformId = (props["AAPL,ig-platform-id"] || props["AAPL,snb-platform-id"] || "") as string;
      const deviceId = (props["device-id"] || "") as string;
      const model = (props.model as string) || igpu;
      const note = (props._note as string) || "";
      const source = (props._source as string) || "canonical";

      await db.prepare(
        `INSERT OR IGNORE INTO igpu_configs (generation, cpu_model, igpu, platform_id, device_id, model, device_properties, _note, _source)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(generation, cpuModel, igpu, platformId, deviceId, model, JSON.stringify(props), note, source).run();

      imported++;
      count++;
      globalIndex++;
    }
    if (!finished) break;
  }

  return {
    imported,
    skipped: 0,
    errors: 0,
    nextCursor: finished ? null : nextCursor,
    finished,
    total: count,
  };
}

async function importMbConfigBatch(
  db: D1Database,
  data: Record<string, Record<string, Record<string, Record<string, unknown>>>>,
  cursor: number,
  batchSize: number
): Promise<ImportResult> {
  let imported = 0;
  let count = 0;
  let globalIndex = 0;
  let finished = true;
  let nextCursor: number | null = null;

  for (const [generation, vendors] of Object.entries(data)) {
    // Determine platform from generation name
    const platform = generation.toLowerCase().includes("amd") ? "AMD" : "Intel";

    for (const [vendor, vendorCodes] of Object.entries(vendors)) {
      for (const [vendorCode, boards] of Object.entries(vendorCodes)) {
        for (const [boardModel, configData] of Object.entries(boards)) {
          if (globalIndex < cursor) { globalIndex++; continue; }
          if (imported >= batchSize) { nextCursor = globalIndex; finished = false; break; }

          // Extract chipset from board model or generation
          const chipset = extractChipset(boardModel, generation);

          await db.prepare(
            `INSERT OR IGNORE INTO mb_configs (platform, generation, vendor, vendor_code, chipset, board_model, config_data)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          ).bind(platform, generation, vendor, vendorCode, chipset, boardModel, JSON.stringify(configData)).run();

          imported++;
          count++;
          globalIndex++;
        }
        if (!finished) break;
      }
      if (!finished) break;
    }
    if (!finished) break;
  }

  return {
    imported,
    skipped: 0,
    errors: 0,
    nextCursor: finished ? null : nextCursor,
    finished,
    total: count,
  };
}

function extractChipset(boardModel: string, generation: string): string {
  // Common chipset patterns: Z490, B550, X570, H410, Z690, etc.
  const match = boardModel.match(/\b([ZXBHAQ]\d{2,3})\b/i);
  if (match) return match[1].toUpperCase();

  // Try from generation
  const genMatch = generation.match(/\b([ZXBHAQ]\d{2,3})\b/i);
  if (genMatch) return genMatch[1].toUpperCase();

  return "Unknown";
}
