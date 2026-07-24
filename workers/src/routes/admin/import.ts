import { Hono } from "hono";
import type { Bindings } from "../..";
import { ok, error } from "../../utils/response";
import { importFromJsonBatch } from "../../services/seed-import";

const app = new Hono<{ Bindings: Bindings }>();

// POST /api/admin/import — 分批导入（cursor 分页）
app.post("/", async (c) => {
  const body = await c.req.json<{
    type: "igpu" | "mbconfig";
    r2Key: string;
    cursor?: number;
    batchSize?: number;
  }>();

  if (!body.type || !body.r2Key) {
    return error(c, "type and r2Key are required");
  }

  if (!["igpu", "mbconfig"].includes(body.type)) {
    return error(c, "type must be 'igpu' or 'mbconfig'");
  }

  // Read JSON from R2
  const obj = await c.env.R2.get(body.r2Key);
  if (!obj) return error(c, "File not found in R2");

  const text = await obj.text();
  const data = JSON.parse(text);

  const batchSize = body.batchSize || 100;
  const cursor = body.cursor || 0;

  const result = await importFromJsonBatch(
    c.env.DB, body.type, data, cursor, batchSize
  );

  return ok(c, result);
});

// POST /api/admin/import/upload-json — 上传 JSON 到 R2 供后续导入
app.post("/upload-json", async (c) => {
  const formData = await c.req.formData();
  const file = formData.get("file") as File | null;
  const importType = formData.get("type") as string || "mbconfig";

  if (!file) return error(c, "File is required");
  if (file.size > 10 * 1024 * 1024) return error(c, "File too large (max 10MB)");

  const buffer = await file.arrayBuffer();
  const key = `import/${importType}_${Date.now()}.json`;
  await c.env.R2.put(key, buffer);

  return ok(c, { key, size: file.size, type: importType });
});

export { app as adminImportRoutes };
