import { Hono } from "hono";
import type { Bindings } from "..";
import { optionalAuth } from "../middleware/auth";
import type { AuthContext } from "../middleware/auth";
import { createSubmission, getSubmissionById, updateSubmissionFields } from "../db/queries";
import { ok, error, notFound } from "../utils/response";
import { processEfiZip } from "../services/zip";
import { md5Hash } from "../utils/md5";
import { parsePlist } from "../services/plist";

const app = new Hono<{ Bindings: Bindings; Variables: { user?: AuthContext["Variables"]["user"] } }>();

// Anonymous user ID for submissions without login
const ANON_USER_ID = "anon-00000000-0000-0000-0000-000000000000";

// Helper: ensure anonymous user exists in DB (called once per submission)
async function ensureAnonUser(db: D1Database) {
  const exists = await db.prepare("SELECT id FROM users WHERE id = ?").bind(ANON_USER_ID).first();
  if (!exists) {
    const now = new Date().toISOString();
    await db.prepare(
      "INSERT OR IGNORE INTO users (id, email, password_hash, role, created_at, updated_at) VALUES (?, ?, ?, 'user', ?, ?)"
    ).bind(ANON_USER_ID, "anonymous@local", "", now, now).run();
  }
}

// Helper: verify Turnstile token
async function verifyTurnstile(token: string | undefined, secretKey: string): Promise<boolean> {
  if (!token || !secretKey) return !secretKey; // if no secret configured, skip verification
  try {
    const form = new FormData();
    form.append("secret", secretKey);
    form.append("response", token);
    const result = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: form,
    });
    const data = await result.json() as { success: boolean };
    return data.success;
  } catch {
    return false;
  }
}

// POST /api/submissions — 可选登录，未登录则为匿名提交
app.post("/", optionalAuth, async (c) => {
  const user = c.get("user");
  const contentType = c.req.header("Content-Type") || "";

  // Turnstile verification (check from header or form field)
  const turnstileToken = c.req.header("X-Turnstile-Token") || undefined;
  const turnstileSecret = c.env.TURNSTILE_SECRET_KEY || "";
  if (turnstileSecret) {
    const formData = contentType.includes("multipart/form-data")
      ? await c.req.formData()
      : null;
    const token = turnstileToken || (formData?.get("cf-turnstile-response") as string) || "";
    if (!token) return error(c, "Turnstile verification required", 400);
    const valid = await verifyTurnstile(token, turnstileSecret);
    if (!valid) return error(c, "Turnstile verification failed", 400);
  }

  const userId = user?.id || ANON_USER_ID;
  if (!user) await ensureAnonUser(c.env.DB);

  if (contentType.includes("multipart/form-data")) {
    const fd = await c.req.formData();
    const configFile = fd.get("config") as File | null;
    const efiFile = fd.get("efi") as File | null;
    const platform = (fd.get("platform") as string) || "Unknown";
    const osVersion = (fd.get("os_version") as string) || "Unk";
    const boardModel = (fd.get("board_model") as string) || "Unknown";
    const chipset = (fd.get("chipset") as string) || "Unknown";
    const cpu = (fd.get("cpu") as string) || "Unknown";
    const igpu = (fd.get("igpu") as string) || "Unk";
    const dgpuVendor = (fd.get("dgpu_vendor") as string) || "Unk";
    const dgpuSeries = (fd.get("dgpu_series") as string) || "Unk";
    const dgpuModel = (fd.get("dgpu_model") as string) || "Unk";
    const audioVendor = (fd.get("audio_vendor") as string) || "Unk";
    const audioModel = (fd.get("audio_model") as string) || "Unk";
    const audioType = (fd.get("audio_type") as string) || "Onboard PCI";
    const diskVendor = (fd.get("disk_vendor") as string) || "Unk";
    const diskModel = (fd.get("disk_model") as string) || "Unk";
    const diskType = (fd.get("disk_type") as string) || "Unk";
    const eth = (fd.get("eth") as string) || "Unk";
    const wifi = (fd.get("wifi") as string) || "Unk";
    const usbEth = (fd.get("usb_eth") as string) || "Unk";
    const kbType = (fd.get("kb_type") as string) || "USB";
    const inputType = (fd.get("input_type") as string) || "Unk";
    const specialDevices = (fd.get("special_devices") as string) || "[]";

    let configR2Key: string | null = null;
    let efiZipR2Key: string | null = null;
    let configJson: string | null = null;

    if (configFile && configFile.size > 0 && configFile.size < 2 * 1024 * 1024) {
      const fileBuffer = await configFile.arrayBuffer();
      const fileHash = await md5Hash(new Uint8Array(fileBuffer));
      const key = `configs/submissions/${userId}/${fileHash}.plist`;
      await c.env.R2.put(key, fileBuffer);
      configR2Key = key;

      // Parse plist XML → JSON
      try {
        const text = new TextDecoder().decode(fileBuffer);
        const parsed = parsePlist(text);
        configJson = JSON.stringify(parsed);
      } catch { /* non-fatal, keep configJson null */ }
    }

    if (efiFile && efiFile.size > 0 && efiFile.size < 25 * 1024 * 1024) {
      const fileBuffer = await efiFile.arrayBuffer();
      const fileHash = await md5Hash(new Uint8Array(fileBuffer));
      const zipKey = `configs/submissions/${userId}/efi_${fileHash}.zip`;
      await c.env.R2.put(zipKey, fileBuffer);

      try {
        await processEfiZip(new Uint8Array(fileBuffer), c.env.R2);
        efiZipR2Key = zipKey;
      } catch (err) {
        console.error("ZIP processing failed:", err);
      }
    }

    const submissionId = crypto.randomUUID();
    await createSubmission(c.env.DB, {
      id: submissionId,
      user_id: userId,
      platform, os_version: osVersion, board_model: boardModel,
      chipset, cpu, igpu,
      dgpu_vendor: dgpuVendor, dgpu_series: dgpuSeries, dgpu_model: dgpuModel,
      audio_vendor: audioVendor, audio_model: audioModel, audio_type: audioType,
      disk_vendor: diskVendor, disk_model: diskModel, disk_type: diskType,
      eth, wifi, usb_eth: usbEth,
      kb_type: kbType, input_type: inputType,
      special_devices: specialDevices,
      config_r2_key: configR2Key,
      efi_zip_r2_key: efiZipR2Key,
      config_json: configJson,
      status: "pending",
      reviewer_id: null,
      reviewed_at: null,
    });

    return ok(c, { id: submissionId, message: "Submission received, pending review" }, 201);
  }

  // JSON body (manual entry without files)
  const body = await c.req.json<Record<string, string>>();
  const submissionId = crypto.randomUUID();
  await createSubmission(c.env.DB, {
    id: submissionId,
    user_id: userId,
    platform: body.platform || "Unknown",
    os_version: body.os_version || "Unk",
    board_model: body.board_model || "Unknown",
    chipset: body.chipset || "Unknown",
    cpu: body.cpu || "Unknown",
    igpu: body.igpu || "Unk",
    dgpu_vendor: body.dgpu_vendor || "Unk",
    dgpu_series: body.dgpu_series || "Unk",
    dgpu_model: body.dgpu_model || "Unk",
    audio_vendor: body.audio_vendor || "Unk",
    audio_model: body.audio_model || "Unk",
    audio_type: body.audio_type || "Onboard PCI",
    disk_vendor: body.disk_vendor || "Unk",
    disk_model: body.disk_model || "Unk",
    disk_type: body.disk_type || "Unk",
    eth: body.eth || "Unk",
    wifi: body.wifi || "Unk",
    usb_eth: body.usb_eth || "Unk",
    kb_type: body.kb_type || "USB",
    input_type: body.input_type || "Unk",
    special_devices: body.special_devices || "[]",
    config_r2_key: null,
    efi_zip_r2_key: null,
    status: "pending",
    reviewer_id: null,
    reviewed_at: null,
  });

  return ok(c, { id: submissionId, message: "Submission received, pending review" }, 201);
});

// GET /api/submissions/my — 登录用户的提交
app.get("/my", optionalAuth, async (c) => {
  const user = c.get("user");
  if (!user) return ok(c, { items: [], total: 0, page: 1, pageSize: 20 });

  const page = parseInt(c.req.query("page") || "1");
  const pageSize = parseInt(c.req.query("pageSize") || "20");
  const offset = (page - 1) * pageSize;

  const { results } = await c.env.DB.prepare(
    "SELECT * FROM submissions WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?"
  ).bind(user.id, pageSize, offset).all();

  const { total } = (await c.env.DB.prepare(
    "SELECT COUNT(*) as total FROM submissions WHERE user_id = ?"
  ).bind(user.id).first<{ total: number }>()) || { total: 0 };

  return ok(c, { items: results, total, page, pageSize });
});

// PUT /api/submissions/:id — 用户编辑自己的 pending 提交
app.put("/:id", optionalAuth, async (c) => {
  const user = c.get("user");
  if (!user) return error(c, "Login required", 401);
  const id = c.req.param("id");
  const sub = await getSubmissionById(c.env.DB, id);
  if (!sub) return notFound(c, "Submission not found");
  if (sub.user_id !== user.id) return error(c, "Not your submission", 403);
  if (sub.status !== "pending") return error(c, "Only pending submissions can be edited", 403);

  const body = await c.req.json<Record<string, string>>();
  const allowed = ["platform","os_version","board_model","chipset","cpu","igpu","dgpu_vendor","dgpu_series","dgpu_model","audio_vendor","audio_model","audio_type","disk_vendor","disk_model","disk_type","eth","wifi","usb_eth","kb_type","input_type","special_devices"];
  const updates: Record<string, string> = {};
  for (const f of allowed) {
    if (body[f] !== undefined) updates[f] = body[f];
  }
  if (Object.keys(updates).length === 0) return error(c, "No fields to update");

  await updateSubmissionFields(c.env.DB, id, updates);
  return ok(c, { message: "Updated" });
});

// GET /api/submissions/:id
app.get("/:id", async (c) => {
  const id = c.req.param("id");
  const sub = await getSubmissionById(c.env.DB, id);
  if (!sub) return notFound(c, "Submission not found");
  return ok(c, sub);
});

export { app as submissionRoutes };
