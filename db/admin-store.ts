import { getCommunityDatabase, getCoreDatabase } from "./bindings";

export type AdminFile = {
  id: string;
  object_key: string;
  file_name: string;
  content_type: string;
  size: number;
  category: string;
  visibility: "public" | "private";
  description: string;
  uploaded_by: string;
  created_at: string;
  storage_provider: "d1" | "imagekit";
  external_file_id: string | null;
  external_url: string | null;
};

export type AdminFileWithBlob = AdminFile & {
  file_blob?: ArrayBuffer | ArrayBufferView;
  file_blob_hex?: string;
};

export function fileBlobToBytes(blob: unknown) {
  if (!blob) return null;
  if (typeof blob === "string") {
    if (!/^(?:[0-9a-f]{2})*$/i.test(blob)) return null;
    const bytes = new Uint8Array(blob.length / 2);
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Number.parseInt(blob.slice(index * 2, index * 2 + 2), 16);
    }
    return bytes.buffer;
  }
  const value = blob as { buffer?: ArrayBufferLike; byteOffset?: number; byteLength?: number };
  if (typeof value.byteLength !== "number" || value.byteLength <= 0) return null;
  if (value.buffer) {
    return new Uint8Array(value.buffer, value.byteOffset || 0, value.byteLength).slice().buffer;
  }
  return new Uint8Array(blob as ArrayBuffer).slice().buffer;
}

export type DeploymentEvent = {
  id: string;
  file_id: string;
  action: "validate" | "test" | "deploy" | "rollback";
  status: "pending" | "requested" | "success" | "failed";
  note: string;
  created_by: string;
  created_at: string;
};

export type SiteSetting = {
  key: string;
  value: string;
  updated_by: string;
  updated_at: string;
};

export type LineUser = {
  line_user_id: string;
  display_name: string;
  picture_url: string;
  status: "friend" | "blocked" | "seen";
  first_seen_at: string;
  last_seen_at: string;
};

export type SchoolDataDraft = {
  id: string;
  school_code: string;
  school_name: string;
  region_code: string;
  source_file: string;
  base_sha: string;
  commit_sha: string;
  commit_url: string;
  base_values_json: string;
  updates_json: string;
  status: "draft" | "published" | "conflict";
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
};

export type SchoolDataAudit = {
  id: string;
  occurred_at: string;
  admin_id: string;
  admin_name: string;
  action: "draft" | "preview" | "publish" | "rollback";
  status: "success" | "failed" | "conflict" | "pending";
  school_code: string;
  school_name: string;
  region_code: string;
  source_file: string;
  field: string;
  old_value: string;
  new_value: string;
  commit_sha: string;
  error_message: string;
};

export function getCommunityD1() {
  return getCommunityDatabase();
}

export function getCoreD1() {
  return getCoreDatabase();
}

export async function ensureSiteSettingsSchema() {
  const db = getCoreD1();
  await db.prepare(`CREATE TABLE IF NOT EXISTS site_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT '',
    updated_by TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`).run();

  // Ensure all 15 regional slot statuses are explicitly initialized in Cloudflare D1
  await db.prepare(`
    INSERT INTO site_settings (key, value, updated_by, updated_at) VALUES
    ('region_status_tp', 'available', 'system', datetime('now')),
    ('region_status_taoyuan-lienchiang', 'available', 'system', datetime('now')),
    ('region_status_hsinchu-miaoli', 'available', 'system', datetime('now')),
    ('region_status_ct', 'available', 'system', datetime('now')),
    ('region_status_kaohsiung', 'available', 'system', datetime('now')),
    ('region_status_changhua', 'available', 'system', datetime('now')),
    ('region_status_tainan', 'available', 'system', datetime('now')),
    ('region_status_yunlin', 'verifying', 'system', datetime('now')),
    ('region_status_chiayi', 'verifying', 'system', datetime('now')),
    ('region_status_pingtung', 'verifying', 'system', datetime('now')),
    ('region_status_ilan', 'verifying', 'system', datetime('now')),
    ('region_status_hualien', 'verifying', 'system', datetime('now')),
    ('region_status_taitung', 'verifying', 'system', datetime('now')),
    ('region_status_penghu', 'verifying', 'system', datetime('now')),
    ('region_status_kinmen', 'verifying', 'system', datetime('now')),
    ('ai_assistant_enabled', '1', 'system', datetime('now'))
    ON CONFLICT(key) DO NOTHING
  `).run().catch(() => {});
}

export async function ensureAdminSchema() {
  const db = getCommunityD1();
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS admin_files (
      id TEXT PRIMARY KEY,
      object_key TEXT NOT NULL UNIQUE,
      file_name TEXT NOT NULL,
      content_type TEXT NOT NULL,
      size INTEGER NOT NULL,
      category TEXT NOT NULL DEFAULT 'general',
      visibility TEXT NOT NULL DEFAULT 'public',
      description TEXT NOT NULL DEFAULT '',
      uploaded_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      storage_provider TEXT NOT NULL DEFAULT 'd1',
      external_file_id TEXT,
      external_url TEXT,
      file_blob BLOB
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_admin_files_created_at
      ON admin_files(created_at)`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_admin_files_visibility
      ON admin_files(visibility)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS deployment_events (
      id TEXT PRIMARY KEY,
      file_id TEXT NOT NULL,
      action TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      note TEXT NOT NULL DEFAULT '',
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_deployment_events_created_at
      ON deployment_events(created_at)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS school_data_drafts (
      id TEXT PRIMARY KEY,
      school_code TEXT NOT NULL,
      school_name TEXT NOT NULL,
      region_code TEXT NOT NULL,
      source_file TEXT NOT NULL,
      base_sha TEXT NOT NULL DEFAULT '',
      commit_sha TEXT NOT NULL DEFAULT '',
      commit_url TEXT NOT NULL DEFAULT '',
      base_values_json TEXT NOT NULL,
      updates_json TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'draft',
      created_by TEXT NOT NULL,
      updated_by TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(school_code, region_code, created_by)
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_school_data_drafts_status
      ON school_data_drafts(status, updated_at)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS school_data_audit (
      id TEXT PRIMARY KEY,
      occurred_at TEXT NOT NULL,
      admin_id TEXT NOT NULL,
      admin_name TEXT NOT NULL,
      action TEXT NOT NULL,
      status TEXT NOT NULL,
      school_code TEXT NOT NULL,
      school_name TEXT NOT NULL,
      region_code TEXT NOT NULL,
      source_file TEXT NOT NULL,
      field TEXT NOT NULL DEFAULT '',
      old_value TEXT NOT NULL DEFAULT '',
      new_value TEXT NOT NULL DEFAULT '',
      commit_sha TEXT NOT NULL DEFAULT '',
      error_message TEXT NOT NULL DEFAULT ''
    )`),
    db.prepare(`CREATE INDEX IF NOT EXISTS idx_school_data_audit_lookup
      ON school_data_audit(school_code, occurred_at)`),
    db.prepare(`CREATE TABLE IF NOT EXISTS admin_rate_limits (
      key TEXT PRIMARY KEY,
      window_started_at INTEGER NOT NULL,
      request_count INTEGER NOT NULL DEFAULT 0
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS external_media_cleanup (
      id TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      file_id TEXT NOT NULL,
      last_error TEXT NOT NULL DEFAULT '',
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(provider, file_id)
    )`),
  ]);
  await ensureSiteSettingsSchema();
  const columns = await db.prepare("PRAGMA table_info(admin_files)").all<{ name: string }>();
  const names = new Set((columns.results ?? []).map((column) => column.name));
  if (!names.has("storage_provider")) await db.prepare("ALTER TABLE admin_files ADD COLUMN storage_provider TEXT NOT NULL DEFAULT 'd1'").run();
  if (!names.has("external_file_id")) await db.prepare("ALTER TABLE admin_files ADD COLUMN external_file_id TEXT").run();
  if (!names.has("external_url")) await db.prepare("ALTER TABLE admin_files ADD COLUMN external_url TEXT").run();
  const draftColumns = await db.prepare("PRAGMA table_info(school_data_drafts)").all<{ name: string }>();
  const draftNames = new Set((draftColumns.results ?? []).map((column) => column.name));
  if (!draftNames.has("commit_sha")) await db.prepare("ALTER TABLE school_data_drafts ADD COLUMN commit_sha TEXT NOT NULL DEFAULT ''").run();
  if (!draftNames.has("commit_url")) await db.prepare("ALTER TABLE school_data_drafts ADD COLUMN commit_url TEXT NOT NULL DEFAULT ''").run();
}

export async function consumeAdminRateLimit(input: { key: string; limit: number; windowSeconds: number }) {
  await ensureAdminSchema();
  const now = Math.floor(Date.now() / 1000);
  const cutoff = now - input.windowSeconds;
  const row = await getCommunityD1().prepare(`INSERT INTO admin_rate_limits (key, window_started_at, request_count)
    VALUES (?, ?, 1)
    ON CONFLICT(key) DO UPDATE SET
      window_started_at = CASE WHEN window_started_at <= ? THEN excluded.window_started_at ELSE window_started_at END,
      request_count = CASE WHEN window_started_at <= ? THEN 1 ELSE request_count + 1 END
    RETURNING window_started_at, request_count`)
    .bind(input.key, now, cutoff, cutoff).first<{ window_started_at: number; request_count: number }>();
  const count = Number(row?.request_count || 1);
  return { allowed: count <= input.limit, count, retryAfterSeconds: Math.max(1, Number(row?.window_started_at || now) + input.windowSeconds - now) };
}

export async function getSchoolDataDraft(schoolCode: string, regionCode: string, adminId: string) {
  const db = await getCommunityAdminDatabase();
  return db.prepare(`SELECT * FROM school_data_drafts
    WHERE school_code = ? AND region_code = ? AND created_by = ? AND status = 'draft' LIMIT 1`)
    .bind(schoolCode, regionCode, adminId).first<SchoolDataDraft>();
}

export async function upsertSchoolDataDraft(input: Omit<SchoolDataDraft, "id" | "status" | "created_at" | "updated_at" | "commit_sha" | "commit_url">) {
  const db = await getCommunityAdminDatabase();
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  await db.prepare(`INSERT INTO school_data_drafts (
    id, school_code, school_name, region_code, source_file, base_sha, base_values_json,
    updates_json, status, created_by, updated_by, created_at, updated_at, commit_sha, commit_url
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, '', '')
  ON CONFLICT(school_code, region_code, created_by) DO UPDATE SET
    school_name = excluded.school_name,
    source_file = excluded.source_file,
    base_sha = excluded.base_sha,
    base_values_json = excluded.base_values_json,
    updates_json = excluded.updates_json,
    commit_sha = '',
    commit_url = '',
    status = 'draft',
    updated_by = excluded.updated_by,
    updated_at = excluded.updated_at`)
    .bind(id, input.school_code, input.school_name, input.region_code, input.source_file,
      input.base_sha, input.base_values_json, input.updates_json, input.created_by,
      input.updated_by, now, now).run();
  return getSchoolDataDraft(input.school_code, input.region_code, input.created_by);
}

export async function recordSchoolDraftCommit(schoolCode: string, regionCode: string, adminId: string, commitSha: string, commitUrl: string) {
  const db = await getCommunityAdminDatabase();
  const result = await db.prepare(`UPDATE school_data_drafts SET commit_sha = ?, commit_url = ?, updated_at = ?
    WHERE school_code = ? AND region_code = ? AND created_by = ? AND status = 'draft'`)
    .bind(commitSha, commitUrl, new Date().toISOString(), schoolCode, regionCode, adminId).run();
  return (result.meta.changes ?? 0) > 0;
}

export async function markSchoolDataDraftPublished(schoolCode: string, regionCode: string, adminId: string) {
  const db = await getCommunityAdminDatabase();
  const result = await db.prepare(`UPDATE school_data_drafts SET status = 'published', updated_at = ?
    WHERE school_code = ? AND region_code = ? AND created_by = ? AND status = 'draft'`)
    .bind(new Date().toISOString(), schoolCode, regionCode, adminId).run();
  return (result.meta.changes ?? 0) > 0;
}

export async function createSchoolDeploymentAudit(input: Omit<SchoolDataAudit, "id" | "occurred_at" | "action" | "field" | "old_value" | "new_value">) {
  const db = await getCommunityAdminDatabase();
  await db.prepare(`INSERT INTO school_data_audit (
    id, occurred_at, admin_id, admin_name, action, status, school_code, school_name,
    region_code, source_file, field, old_value, new_value, commit_sha, error_message
  )
  SELECT ?, ?, ?, ?, 'deploy', ?, ?, ?, ?, ?, '', '', '', ?, ?
  WHERE NOT EXISTS (
    SELECT 1 FROM school_data_audit WHERE action = 'deploy' AND status = ? AND commit_sha = ?
  )`)
    .bind(crypto.randomUUID(), new Date().toISOString(), input.admin_id, input.admin_name,
      input.status, input.school_code, input.school_name, input.region_code, input.source_file,
      input.commit_sha, input.error_message, input.status, input.commit_sha).run();
}

export async function updateSchoolPublishAuditStatus(commitSha: string, status: "success" | "failed", errorMessage = "") {
  const db = await getCommunityAdminDatabase();
  await db.prepare(`UPDATE school_data_audit SET status = ?, error_message = ?
    WHERE action = 'publish' AND status = 'pending' AND commit_sha = ?`)
    .bind(status, errorMessage, commitSha).run();
}

export async function countPendingSchoolDataDrafts() {
  const db = await getCommunityAdminDatabase();
  const row = await db.prepare(`SELECT COUNT(*) AS count FROM school_data_drafts WHERE status = 'draft'`).first<{ count: number }>();
  return Number(row?.count || 0);
}

export async function createSchoolDataAuditEntries(entries: Array<Omit<SchoolDataAudit, "id" | "occurred_at">>) {
  if (!entries.length) return;
  const db = await getCommunityAdminDatabase();
  const occurredAt = new Date().toISOString();
  await db.batch(entries.map((entry) => db.prepare(`INSERT INTO school_data_audit (
    id, occurred_at, admin_id, admin_name, action, status, school_code, school_name,
    region_code, source_file, field, old_value, new_value, commit_sha, error_message
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(crypto.randomUUID(), occurredAt, entry.admin_id, entry.admin_name, entry.action,
      entry.status, entry.school_code, entry.school_name, entry.region_code, entry.source_file,
      entry.field, entry.old_value, entry.new_value, entry.commit_sha, entry.error_message)));
}

export async function listSchoolDataAudit(filters: { query?: string; admin?: string; field?: string; date?: string } = {}) {
  const db = await getCommunityAdminDatabase();
  const query = `%${filters.query || ""}%`;
  const admin = `%${filters.admin || ""}%`;
  const field = `%${filters.field || ""}%`;
  const date = `${filters.date || ""}%`;
  const result = await db.prepare(`SELECT * FROM school_data_audit
    WHERE (school_name LIKE ? OR school_code LIKE ? OR commit_sha LIKE ?)
      AND (admin_name LIKE ? OR admin_id LIKE ?)
      AND field LIKE ? AND occurred_at LIKE ?
    ORDER BY occurred_at DESC LIMIT 300`)
    .bind(query, query, query, admin, admin, field, date).all<SchoolDataAudit>();
  return result.results ?? [];
}

async function getCommunityAdminDatabase() {
  await ensureAdminSchema();
  return getCommunityD1();
}

export async function listAdminFiles() {
  await ensureAdminSchema();
  const result = await getCommunityD1()
    .prepare(`SELECT id, object_key, file_name, content_type, size, category,
      visibility, description, uploaded_by, created_at, storage_provider, external_file_id, external_url
      FROM admin_files ORDER BY created_at DESC LIMIT 100`)
    .all<AdminFile>();
  return result.results ?? [];
}

export async function listDeploymentFiles() {
  await ensureAdminSchema();
  const result = await getCommunityD1()
    .prepare(`SELECT id, object_key, file_name, content_type, size, category,
      visibility, description, uploaded_by, created_at, storage_provider, external_file_id, external_url
      FROM admin_files WHERE category = 'code-deploy' ORDER BY created_at DESC LIMIT 50`)
    .all<AdminFile>();
  return result.results ?? [];
}

export async function listDeploymentEvents() {
  await ensureAdminSchema();
  const result = await getCommunityD1()
    .prepare(`SELECT id, file_id, action, status, note, created_by, created_at
      FROM deployment_events ORDER BY created_at DESC LIMIT 100`)
    .all<DeploymentEvent>();
  return result.results ?? [];
}

export async function createDeploymentEvent(input: Omit<DeploymentEvent, "created_at">) {
  await ensureAdminSchema();
  await getCommunityD1().prepare(`INSERT INTO deployment_events
    (id, file_id, action, status, note, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .bind(input.id, input.file_id, input.action, input.status, input.note, input.created_by, new Date().toISOString())
    .run();
}

export async function getAdminFile(id: string) {
  await ensureAdminSchema();
  return getCommunityD1()
    .prepare(`SELECT id, object_key, file_name, content_type, size, category,
      visibility, description, uploaded_by, created_at, storage_provider, external_file_id, external_url
      FROM admin_files WHERE id = ? LIMIT 1`)
    .bind(id)
    .first<AdminFile>();
}

export async function getAdminFileBlob(id: string) {
  await ensureAdminSchema();
  return getCommunityD1().prepare(`SELECT id, object_key, file_name, content_type, size,
    category, visibility, description, uploaded_by, created_at, storage_provider, external_file_id, external_url,
    hex(file_blob) AS file_blob_hex
    FROM admin_files WHERE id = ? LIMIT 1`).bind(id).first<AdminFileWithBlob>();
}

export async function createAdminFile(input: AdminFileWithBlob) {
  await ensureAdminSchema();
  const isImage = isImageFile(input);
  if (isImage && (input.storage_provider !== "imagekit" || !input.external_file_id || !isHttps(input.external_url) || input.file_blob)) {
    throw new Error("image_file_requires_imagekit_without_d1_blob");
  }
  if (input.storage_provider === "imagekit" && (!input.external_file_id || !isHttps(input.external_url) || input.file_blob)) {
    throw new Error("imagekit_file_requires_valid_metadata_without_d1_blob");
  }
  await getCommunityD1()
    .prepare(`INSERT INTO admin_files (
      id, object_key, file_name, content_type, size, category, visibility,
      description, uploaded_by, created_at, storage_provider, external_file_id, external_url, file_blob
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(
      input.id,
      input.object_key,
      input.file_name,
      input.content_type,
      input.size,
      input.category,
      input.visibility,
      input.description,
      input.uploaded_by,
      input.created_at,
      input.storage_provider ?? "d1",
      input.external_file_id ?? null,
      input.external_url ?? null,
      input.file_blob,
    )
    .run();
}

function isImageFile(input: AdminFileWithBlob) {
  if (input.content_type.toLowerCase().startsWith("image/") || /\.(?:avif|bmp|gif|jpe?g|png|svg|tiff?|webp)$/i.test(input.file_name)) return true;
  const bytes = fileBlobToBytes(input.file_blob);
  if (!bytes) return false;
  const data = new Uint8Array(bytes);
  return data[0] === 0x89 && data[1] === 0x50 && data[2] === 0x4e && data[3] === 0x47
    || data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff
    || data[0] === 0x47 && data[1] === 0x49 && data[2] === 0x46 && data[3] === 0x38
    || data[0] === 0x52 && data[1] === 0x49 && data[2] === 0x46 && data[3] === 0x46
      && data[8] === 0x57 && data[9] === 0x45 && data[10] === 0x42 && data[11] === 0x50
    || data[0] === 0x42 && data[1] === 0x4d
    || data[0] === 0x49 && data[1] === 0x49 && data[2] === 0x2a && data[3] === 0x00
    || data[0] === 0x4d && data[1] === 0x4d && data[2] === 0x00 && data[3] === 0x2a
    || data[4] === 0x66 && data[5] === 0x74 && data[6] === 0x79 && data[7] === 0x70
    || new TextDecoder().decode(data.subarray(0, 512)).trimStart().toLowerCase().includes("<svg");
}

function isHttps(value: string | null | undefined): value is string {
  try { return typeof value === "string" && new URL(value).protocol === "https:"; }
  catch { return false; }
}

export async function deleteAdminFile(id: string) {
  await ensureAdminSchema();
  const result = await getCommunityD1().prepare("DELETE FROM admin_files WHERE id = ?").bind(id).run();
  return (result.meta.changes ?? 0) > 0;
}

export async function enqueueExternalMediaCleanup(input: { provider: "imagekit"; fileId: string; error: string }) {
  await ensureAdminSchema();
  const now = new Date().toISOString();
  await getCommunityD1().prepare(`INSERT INTO external_media_cleanup (id, provider, file_id, last_error, attempts, created_at, updated_at)
    VALUES (?, ?, ?, ?, 1, ?, ?)
    ON CONFLICT(provider, file_id) DO UPDATE SET last_error = excluded.last_error, attempts = attempts + 1, updated_at = excluded.updated_at`)
    .bind(crypto.randomUUID(), input.provider, input.fileId, input.error.slice(0, 200), now, now).run();
}

export async function listExternalMediaCleanup(limit = 20) {
  await ensureAdminSchema();
  const result = await getCommunityD1().prepare(`SELECT id, provider, file_id, last_error, attempts, created_at, updated_at
    FROM external_media_cleanup ORDER BY updated_at ASC LIMIT ?`).bind(Math.max(1, Math.min(limit, 100))).all<{
      id: string; provider: "imagekit"; file_id: string; last_error: string; attempts: number; created_at: string; updated_at: string;
    }>();
  return result.results ?? [];
}

export async function resolveExternalMediaCleanup(id: string) {
  await ensureAdminSchema();
  await getCommunityD1().prepare("DELETE FROM external_media_cleanup WHERE id = ?").bind(id).run();
}

export async function getEffectiveRegionStatuses(): Promise<Record<string, "available" | "verifying">> {
  try {
    const settings = await listSiteSettings();
    const statuses: Record<string, "available" | "verifying"> = {};
    for (const s of settings) {
      if (s.key.startsWith("region_status_")) {
        const id = s.key.replace("region_status_", "");
        if (s.value === "available" || s.value === "verifying") {
          statuses[id] = s.value;
        }
      }
    }
    return statuses;
  } catch {
    return {};
  }
}

export async function listSiteSettings() {
  await ensureSiteSettingsSchema();
  const result = await getCoreD1()
    .prepare(`SELECT * FROM site_settings ORDER BY key ASC`)
    .all<SiteSetting>();
  return result.results ?? [];
}

export async function getSiteSetting(key: string) {
  await ensureSiteSettingsSchema();
  return getCoreD1()
    .prepare(`SELECT * FROM site_settings WHERE key = ? LIMIT 1`)
    .bind(key)
    .first<SiteSetting>();
}

export async function upsertSiteSetting(
  key: string,
  value: string,
  updatedBy: string,
) {
  await ensureSiteSettingsSchema();
  await getCoreD1()
    .prepare(`INSERT INTO site_settings (key, value, updated_by, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET
        value = excluded.value,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at`)
    .bind(key, value, updatedBy, new Date().toISOString())
    .run();
}

export async function listLineUsers() {
  const result = await getCoreD1().prepare(`SELECT identities.provider_user_id AS line_user_id,
    users.display_name, users.picture_url,
    CASE WHEN friendships.is_friend = 1 THEN 'friend' ELSE 'seen' END AS status,
    identities.created_at AS first_seen_at, identities.updated_at AS last_seen_at
    FROM user_identities identities
    JOIN users ON users.id = identities.user_id
    LEFT JOIN line_friendships friendships ON friendships.user_id = users.id
    WHERE identities.provider = 'line'
    ORDER BY identities.updated_at DESC LIMIT 200`).all<LineUser>();
  return result.results ?? [];
}

export function parseCsvIds(value?: string | null) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function serializeCsvIds(ids: string[]) {
  return Array.from(new Set(ids.map((item) => item.trim()).filter(Boolean))).join(",");
}

export async function listExtraAdminLineUserIds() {
  const setting = await getSiteSetting("admin_line_user_ids_extra");
  return parseCsvIds(setting?.value);
}

export async function addExtraAdminLineUserId(lineUserId: string, updatedBy: string) {
  const current = await listExtraAdminLineUserIds();
  if (!current.includes(lineUserId)) current.push(lineUserId);
  await upsertSiteSetting("admin_line_user_ids_extra", serializeCsvIds(current), updatedBy);
}

export async function removeExtraAdminLineUserId(lineUserId: string, updatedBy: string) {
  const next = (await listExtraAdminLineUserIds()).filter((id) => id !== lineUserId);
  await upsertSiteSetting("admin_line_user_ids_extra", serializeCsvIds(next), updatedBy);
}

export const PUBLIC_SETTING_KEYS = new Set([
  "official_line_url",
  "donation_url",
  "ai_assistant_enabled",
]);

export async function listPublicSiteSettings() {
  const settings = await listSiteSettings();
  return settings.filter((item) => PUBLIC_SETTING_KEYS.has(item.key));
}
