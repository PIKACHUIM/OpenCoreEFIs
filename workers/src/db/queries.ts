import type { User, Submission, MbConfig, IgpuConfig, HardwarePreset } from "../types";

// ── Users ──
export async function getUserByEmail(db: D1Database, email: string): Promise<User | null> {
  const result = await db.prepare("SELECT * FROM users WHERE email = ?").bind(email).first<User>();
  return result || null;
}

export async function getUserById(db: D1Database, id: string): Promise<User | null> {
  const result = await db.prepare("SELECT * FROM users WHERE id = ?").bind(id).first<User>();
  return result || null;
}

export async function createUser(db: D1Database, email: string, passwordHash: string, role: "admin" | "user" = "user"): Promise<User> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db.prepare(
    "INSERT INTO users (id, email, password_hash, email_verified, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).bind(id, email, passwordHash, role === "admin" ? 1 : 0, role, now, now).run();
  return { id, email, email_verified: role === "admin" ? 1 : 0, role, created_at: now, updated_at: now };
}

export async function setUserVerified(db: D1Database, email: string): Promise<void> {
  await db.prepare("UPDATE users SET email_verified = 1, updated_at = ? WHERE email = ?")
    .bind(new Date().toISOString(), email).run();
}

export async function listUsers(db: D1Database, page = 1, pageSize = 20) {
  const offset = (page - 1) * pageSize;
  const { results } = await db.prepare("SELECT id, email, role, created_at, updated_at FROM users ORDER BY created_at DESC LIMIT ? OFFSET ?")
    .bind(pageSize, offset).all<User>();
  const { total: totalRow } = await db.prepare("SELECT COUNT(*) as total FROM users").first<{ total: number }>() || { total: 0 };
  return { items: results, total: totalRow || 0, page, pageSize };
}

export async function updateUserRole(db: D1Database, id: string, role: string): Promise<void> {
  const now = new Date().toISOString();
  await db.prepare("UPDATE users SET role = ?, updated_at = ? WHERE id = ?").bind(role, now, id).run();
}

export async function deleteUser(db: D1Database, id: string): Promise<void> {
  await db.prepare("DELETE FROM users WHERE id = ?").bind(id).run();
}

// ── Submissions ──
export async function createSubmission(db: D1Database, data: Omit<Submission, "created_at">): Promise<void> {
  const now = new Date().toISOString();
  await db.prepare(
    `INSERT INTO submissions (id, user_id, platform, os_version, board_model, chipset, cpu, igpu, dgpu_vendor, dgpu_series, dgpu_model, audio_vendor, audio_model, audio_type, disk_vendor, disk_model, disk_type, eth, wifi, usb_eth, kb_type, input_type, special_devices, config_r2_key, efi_zip_r2_key, config_json, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
  ).bind(data.id, data.user_id, data.platform, data.os_version, data.board_model,
    data.chipset, data.cpu, data.igpu,
    data.dgpu_vendor, data.dgpu_series, data.dgpu_model,
    data.audio_vendor, data.audio_model, data.audio_type,
    data.disk_vendor, data.disk_model, data.disk_type,
    data.eth, data.wifi, data.usb_eth,
    data.kb_type, data.input_type,
    data.special_devices, data.config_r2_key, data.efi_zip_r2_key, data.config_json || null, now).run();
}

export async function listApprovedSubmissions(db: D1Database, platform?: string, vendor?: string, chipset?: string, page = 1, pageSize = 20) {
  let query = "SELECT * FROM submissions WHERE status = 'approved'";
  const params: (string | number)[] = [];
  if (platform) { query += " AND platform = ?"; params.push(platform); }
  if (vendor) { query += " AND vendor = ?"; params.push(vendor); }
  if (chipset) { query += " AND chipset = ?"; params.push(chipset); }
  query += " ORDER BY created_at DESC LIMIT ? OFFSET ?";
  params.push(pageSize, (page - 1) * pageSize);
  const { results } = await db.prepare(query).bind(...params).all<Submission>();
  return results;
}

export async function getSubmissionById(db: D1Database, id: string): Promise<Submission | null> {
  const result = await db.prepare("SELECT * FROM submissions WHERE id = ?").bind(id).first<Submission>();
  return result || null;
}

export async function listPendingSubmissions(db: D1Database, page = 1, pageSize = 20) {
  return listApprovedSubmissions(db, undefined, undefined, undefined, page, pageSize); // reuse to keep it simple; we'll use separate query
}

export async function listAllSubmissions(db: D1Database, statusFilter?: string, page = 1, pageSize = 20) {
  let query = "SELECT * FROM submissions";
  const params: (string | number)[] = [];
  if (statusFilter) { query += " WHERE status = ?"; params.push(statusFilter); }
  query += " ORDER BY created_at DESC LIMIT ? OFFSET ?";
  params.push(pageSize, (page - 1) * pageSize);
  const { results } = await db.prepare(query).bind(...params).all<Submission>();

  const countQuery = statusFilter
    ? "SELECT COUNT(*) as total FROM submissions WHERE status = ?"
    : "SELECT COUNT(*) as total FROM submissions";
  const countParams = statusFilter ? [statusFilter] : [];
  const { total: totalRow } = await db.prepare(countQuery).bind(...countParams).first<{ total: number }>() || { total: 0 };

  return { items: results, total: totalRow || 0, page, pageSize };
}

export async function updateSubmissionStatus(
  db: D1Database, id: string, status: "approved" | "rejected", reviewerId: string
): Promise<void> {
  const now = new Date().toISOString();
  await db.prepare(
    "UPDATE submissions SET status = ?, reviewer_id = ?, reviewed_at = ? WHERE id = ?"
  ).bind(status, reviewerId, now, id).run();
}

export async function deleteSubmission(db: D1Database, id: string): Promise<void> {
  await db.prepare("DELETE FROM submissions WHERE id = ?").bind(id).run();
}

export async function updateSubmissionFields(db: D1Database, id: string, fields: Record<string, string>): Promise<void> {
  const sets = Object.keys(fields).map(k => `${k} = ?`).join(", ");
  const vals = Object.values(fields);
  await db.prepare(`UPDATE submissions SET ${sets}, updated_at = ? WHERE id = ?`)
    .bind(...vals, new Date().toISOString(), id).run();
}

// ── Igpu Configs ──
export async function listIgpuConfigs(db: D1Database, generation?: string, igpu?: string, page = 1, pageSize = 50) {
  const conditions: string[] = [];
  const params: (string | number)[] = [];
  if (generation) { conditions.push("generation LIKE ?"); params.push(`%${generation}%`); }
  if (igpu) { conditions.push("igpu LIKE ?"); params.push(`%${igpu}%`); }
  const whereClause = conditions.length ? " WHERE " + conditions.join(" AND ") : "";
  params.push(pageSize, (page - 1) * pageSize);
  const { results } = await db.prepare(
    `SELECT * FROM igpu_configs${whereClause} ORDER BY generation, cpu_model LIMIT ? OFFSET ?`
  ).bind(...params).all<IgpuConfig>();
  return results;
}

export async function getIgpuConfigById(db: D1Database, id: number): Promise<IgpuConfig | null> {
  return await db.prepare("SELECT * FROM igpu_configs WHERE id = ?").bind(id).first<IgpuConfig>() || null;
}

export async function createIgpuConfig(db: D1Database, data: Omit<IgpuConfig, "id">): Promise<void> {
  await db.prepare(
    `INSERT INTO igpu_configs (generation, cpu_model, igpu, platform_id, device_id, model, device_properties, _note, _source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(data.generation, data.cpu_model, data.igpu, data.platform_id, data.device_id, data.model, data.device_properties, data._note, data._source).run();
}

export async function updateIgpuConfig(db: D1Database, id: number, data: Partial<IgpuConfig>): Promise<void> {
  const fields: string[] = [];
  const params: unknown[] = [];
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined && k !== "id") { fields.push(`${k} = ?`); params.push(v); }
  }
  if (!fields.length) return;
  params.push(id);
  await db.prepare(`UPDATE igpu_configs SET ${fields.join(", ")} WHERE id = ?`).bind(...params).run();
}

export async function deleteIgpuConfig(db: D1Database, id: number): Promise<void> {
  await db.prepare("DELETE FROM igpu_configs WHERE id = ?").bind(id).run();
}

// ── Mb Configs ──
export async function listMbConfigs(
  db: D1Database, platform?: string, vendor?: string, chipset?: string, page = 1, pageSize = 50
) {
  const conditions: string[] = [];
  const params: (string | number)[] = [];
  if (platform) { conditions.push("platform = ?"); params.push(platform); }
  if (vendor) { conditions.push("vendor = ?"); params.push(vendor); }
  if (chipset) { conditions.push("chipset = ?"); params.push(chipset); }
  const whereClause = conditions.length ? " WHERE " + conditions.join(" AND ") : "";
  params.push(pageSize, (page - 1) * pageSize);
  const { results } = await db.prepare(
    `SELECT id, platform, generation, vendor, vendor_code, chipset, board_model FROM mb_configs${whereClause} ORDER BY platform, generation, vendor, board_model LIMIT ? OFFSET ?`
  ).bind(...params).all<MbConfig>();
  return results;
}

export async function getMbConfigById(db: D1Database, id: number): Promise<MbConfig | null> {
  return await db.prepare("SELECT * FROM mb_configs WHERE id = ?").bind(id).first<MbConfig>() || null;
}

export async function createMbConfig(db: D1Database, data: Omit<MbConfig, "id">): Promise<void> {
  await db.prepare(
    `INSERT INTO mb_configs (platform, generation, vendor, vendor_code, chipset, board_model, config_data)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).bind(data.platform, data.generation, data.vendor, data.vendor_code, data.chipset, data.board_model, data.config_data).run();
}

export async function updateMbConfig(db: D1Database, id: number, data: Partial<MbConfig>): Promise<void> {
  const fields: string[] = [];
  const params: unknown[] = [];
  for (const [k, v] of Object.entries(data)) {
    if (v !== undefined && k !== "id") { fields.push(`${k} = ?`); params.push(v); }
  }
  if (!fields.length) return;
  params.push(id);
  await db.prepare(`UPDATE mb_configs SET ${fields.join(", ")} WHERE id = ?`).bind(...params).run();
}

export async function deleteMbConfig(db: D1Database, id: number): Promise<void> {
  await db.prepare("DELETE FROM mb_configs WHERE id = ?").bind(id).run();
}

// ── Hardware Presets ──
export async function listHardwarePresets(db: D1Database, category?: string): Promise<HardwarePreset[]> {
  const query = category
    ? "SELECT * FROM hardware_presets WHERE category = ? ORDER BY sort_order"
    : "SELECT * FROM hardware_presets ORDER BY category, sort_order";
  const { results } = category
    ? await db.prepare(query).bind(category).all<HardwarePreset>()
    : await db.prepare(query).all<HardwarePreset>();
  return results;
}

// ── Stats ──
export async function getStats(db: D1Database) {
  const [usersRow, pendingRow, approvedRow, mbRow, igpuRow] = await Promise.all([
    db.prepare("SELECT COUNT(*) as count FROM users").first<{ count: number }>(),
    db.prepare("SELECT COUNT(*) as count FROM submissions WHERE status = 'pending'").first<{ count: number }>(),
    db.prepare("SELECT COUNT(*) as count FROM submissions WHERE status = 'approved'").first<{ count: number }>(),
    db.prepare("SELECT COUNT(*) as count FROM mb_configs").first<{ count: number }>(),
    db.prepare("SELECT COUNT(*) as count FROM igpu_configs").first<{ count: number }>(),
  ]);
  return {
    totalUsers: usersRow?.count || 0,
    pendingSubmissions: pendingRow?.count || 0,
    approvedSubmissions: approvedRow?.count || 0,
    totalMbConfigs: mbRow?.count || 0,
    totalIgpuConfigs: igpuRow?.count || 0,
  };
}
