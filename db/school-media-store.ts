import { getCommunityDatabase } from "./bindings";

export type SchoolMediaMetadata = {
  school_code: string;
  file_id: string;
  storage_provider: "imagekit" | "wikimedia" | "external";
  image_url: string;
  thumbnail_url: string;
  source: "jshs-owned" | "official-school-site" | "licensed-public" | "admin-provided" | "wikimedia-commons";
  source_url: string;
  license: string;
  credit: string;
  alt: string;
  updated_by: string;
  updated_at: string;
  sort_order: number;
  is_cover: boolean;
  // Provenance & Creative Commons attribution fields
  source_type?: string;
  source_article_url?: string;
  source_file_page_url?: string;
  source_image_url?: string;
  author_name?: string;
  license_name?: string;
  license_url?: string;
  attribution_text?: string;
  modification_notes?: string;
  verification_status?: "verified" | "pending" | "ineligible" | "manual_check";
  publication_status?: "published" | "draft" | "archived";
  verified_at?: string;
};

export type SchoolMediaDraft = Omit<SchoolMediaMetadata, "is_cover" | "sort_order"> & {
  id: string;
  created_by: string;
  created_at: string;
  status: "draft" | "published";
};

async function ensureSchema() {
  const db = getCommunityDatabase();
  await db.prepare(`CREATE TABLE IF NOT EXISTS school_media_metadata (
    school_code TEXT PRIMARY KEY,
    file_id TEXT NOT NULL,
    storage_provider TEXT NOT NULL,
    image_url TEXT NOT NULL,
    thumbnail_url TEXT NOT NULL,
    alt TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL,
    source_url TEXT NOT NULL DEFAULT '',
    license TEXT NOT NULL,
    credit TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_cover INTEGER NOT NULL DEFAULT 1,
    source_type TEXT NOT NULL DEFAULT 'official-school-site',
    source_article_url TEXT NOT NULL DEFAULT '',
    source_file_page_url TEXT NOT NULL DEFAULT '',
    source_image_url TEXT NOT NULL DEFAULT '',
    author_name TEXT NOT NULL DEFAULT '',
    license_name TEXT NOT NULL DEFAULT '',
    license_url TEXT NOT NULL DEFAULT '',
    attribution_text TEXT NOT NULL DEFAULT '',
    modification_notes TEXT NOT NULL DEFAULT '',
    verification_status TEXT NOT NULL DEFAULT 'verified',
    publication_status TEXT NOT NULL DEFAULT 'published',
    verified_at TEXT NOT NULL DEFAULT '',
    updated_by TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`).run();

  const metaCols = await db.prepare("PRAGMA table_info(school_media_metadata)").all<{ name: string }>();
  const metaNames = new Set((metaCols.results ?? []).map((c) => c.name));
  if (!metaNames.has("sort_order")) await db.prepare("ALTER TABLE school_media_metadata ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0").run();
  if (!metaNames.has("is_cover")) await db.prepare("ALTER TABLE school_media_metadata ADD COLUMN is_cover INTEGER NOT NULL DEFAULT 1").run();
  if (!metaNames.has("source_url")) await db.prepare("ALTER TABLE school_media_metadata ADD COLUMN source_url TEXT NOT NULL DEFAULT ''").run();
  if (!metaNames.has("credit")) await db.prepare("ALTER TABLE school_media_metadata ADD COLUMN credit TEXT NOT NULL DEFAULT ''").run();
  if (!metaNames.has("source_type")) await db.prepare("ALTER TABLE school_media_metadata ADD COLUMN source_type TEXT NOT NULL DEFAULT 'official-school-site'").run();
  if (!metaNames.has("source_article_url")) await db.prepare("ALTER TABLE school_media_metadata ADD COLUMN source_article_url TEXT NOT NULL DEFAULT ''").run();
  if (!metaNames.has("source_file_page_url")) await db.prepare("ALTER TABLE school_media_metadata ADD COLUMN source_file_page_url TEXT NOT NULL DEFAULT ''").run();
  if (!metaNames.has("source_image_url")) await db.prepare("ALTER TABLE school_media_metadata ADD COLUMN source_image_url TEXT NOT NULL DEFAULT ''").run();
  if (!metaNames.has("author_name")) await db.prepare("ALTER TABLE school_media_metadata ADD COLUMN author_name TEXT NOT NULL DEFAULT ''").run();
  if (!metaNames.has("license_name")) await db.prepare("ALTER TABLE school_media_metadata ADD COLUMN license_name TEXT NOT NULL DEFAULT ''").run();
  if (!metaNames.has("license_url")) await db.prepare("ALTER TABLE school_media_metadata ADD COLUMN license_url TEXT NOT NULL DEFAULT ''").run();
  if (!metaNames.has("attribution_text")) await db.prepare("ALTER TABLE school_media_metadata ADD COLUMN attribution_text TEXT NOT NULL DEFAULT ''").run();
  if (!metaNames.has("modification_notes")) await db.prepare("ALTER TABLE school_media_metadata ADD COLUMN modification_notes TEXT NOT NULL DEFAULT ''").run();
  if (!metaNames.has("verification_status")) await db.prepare("ALTER TABLE school_media_metadata ADD COLUMN verification_status TEXT NOT NULL DEFAULT 'verified'").run();
  if (!metaNames.has("publication_status")) await db.prepare("ALTER TABLE school_media_metadata ADD COLUMN publication_status TEXT NOT NULL DEFAULT 'published'").run();
  if (!metaNames.has("verified_at")) await db.prepare("ALTER TABLE school_media_metadata ADD COLUMN verified_at TEXT NOT NULL DEFAULT ''").run();

  await db.prepare(`CREATE TABLE IF NOT EXISTS school_media_drafts (
    id TEXT PRIMARY KEY,
    school_code TEXT NOT NULL,
    file_id TEXT NOT NULL,
    storage_provider TEXT NOT NULL,
    image_url TEXT NOT NULL,
    thumbnail_url TEXT NOT NULL,
    source TEXT NOT NULL,
    source_url TEXT NOT NULL DEFAULT '',
    license TEXT NOT NULL,
    credit TEXT NOT NULL DEFAULT '',
    alt TEXT NOT NULL DEFAULT '',
    source_type TEXT NOT NULL DEFAULT 'official-school-site',
    source_article_url TEXT NOT NULL DEFAULT '',
    source_file_page_url TEXT NOT NULL DEFAULT '',
    source_image_url TEXT NOT NULL DEFAULT '',
    author_name TEXT NOT NULL DEFAULT '',
    license_name TEXT NOT NULL DEFAULT '',
    license_url TEXT NOT NULL DEFAULT '',
    attribution_text TEXT NOT NULL DEFAULT '',
    modification_notes TEXT NOT NULL DEFAULT '',
    verification_status TEXT NOT NULL DEFAULT 'pending',
    publication_status TEXT NOT NULL DEFAULT 'draft',
    verified_at TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL,
    updated_by TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    UNIQUE(school_code, created_by)
  )`).run();

  const draftCols = await db.prepare("PRAGMA table_info(school_media_drafts)").all<{ name: string }>();
  const draftNames = new Set((draftCols.results ?? []).map((c) => c.name));
  if (!draftNames.has("source_type")) await db.prepare("ALTER TABLE school_media_drafts ADD COLUMN source_type TEXT NOT NULL DEFAULT 'official-school-site'").run();
  if (!draftNames.has("source_article_url")) await db.prepare("ALTER TABLE school_media_drafts ADD COLUMN source_article_url TEXT NOT NULL DEFAULT ''").run();
  if (!draftNames.has("source_file_page_url")) await db.prepare("ALTER TABLE school_media_drafts ADD COLUMN source_file_page_url TEXT NOT NULL DEFAULT ''").run();
  if (!draftNames.has("source_image_url")) await db.prepare("ALTER TABLE school_media_drafts ADD COLUMN source_image_url TEXT NOT NULL DEFAULT ''").run();
  if (!draftNames.has("author_name")) await db.prepare("ALTER TABLE school_media_drafts ADD COLUMN author_name TEXT NOT NULL DEFAULT ''").run();
  if (!draftNames.has("license_name")) await db.prepare("ALTER TABLE school_media_drafts ADD COLUMN license_name TEXT NOT NULL DEFAULT ''").run();
  if (!draftNames.has("license_url")) await db.prepare("ALTER TABLE school_media_drafts ADD COLUMN license_url TEXT NOT NULL DEFAULT ''").run();
  if (!draftNames.has("attribution_text")) await db.prepare("ALTER TABLE school_media_drafts ADD COLUMN attribution_text TEXT NOT NULL DEFAULT ''").run();
  if (!draftNames.has("modification_notes")) await db.prepare("ALTER TABLE school_media_drafts ADD COLUMN modification_notes TEXT NOT NULL DEFAULT ''").run();
  if (!draftNames.has("verification_status")) await db.prepare("ALTER TABLE school_media_drafts ADD COLUMN verification_status TEXT NOT NULL DEFAULT 'pending'").run();
  if (!draftNames.has("publication_status")) await db.prepare("ALTER TABLE school_media_drafts ADD COLUMN publication_status TEXT NOT NULL DEFAULT 'draft'").run();
  if (!draftNames.has("verified_at")) await db.prepare("ALTER TABLE school_media_drafts ADD COLUMN verified_at TEXT NOT NULL DEFAULT ''").run();

  await db.prepare("CREATE INDEX IF NOT EXISTS idx_school_media_drafts_status ON school_media_drafts(status, updated_at)").run();
  await db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS idx_school_media_drafts_one_pending_per_school ON school_media_drafts(school_code) WHERE status = 'draft'").run();
}

const SELECT_METADATA_FIELDS = `school_code, file_id, storage_provider, image_url, thumbnail_url,
  source, source_url, license, credit, alt, updated_by, updated_at, sort_order, is_cover,
  source_type, source_article_url, source_file_page_url, source_image_url,
  author_name, license_name, license_url, attribution_text, modification_notes,
  verification_status, publication_status, verified_at`;

const SELECT_DRAFT_FIELDS = `id, school_code, file_id, storage_provider, image_url,
  thumbnail_url, source, source_url, license, credit, alt,
  source_type, source_article_url, source_file_page_url, source_image_url,
  author_name, license_name, license_url, attribution_text, modification_notes,
  verification_status, publication_status, verified_at,
  updated_by, updated_at, created_by, created_at, status`;

export async function listSchoolMediaMetadata(): Promise<SchoolMediaMetadata[]> {
  const db = getCommunityDatabase();
  await ensureSchema();
  const result = await db.prepare(`SELECT ${SELECT_METADATA_FIELDS}
    FROM school_media_metadata ORDER BY sort_order, updated_at DESC`).all<Omit<SchoolMediaMetadata, "is_cover"> & { is_cover: number }>();
  return (result.results ?? []).map((row) => ({ ...row, is_cover: row.is_cover === 1 }));
}

export async function getSchoolMediaMetadata(schoolCode: string): Promise<SchoolMediaMetadata | null> {
  const db = getCommunityDatabase();
  await ensureSchema();
  const item = await db.prepare(`SELECT ${SELECT_METADATA_FIELDS}
    FROM school_media_metadata WHERE school_code = ? LIMIT 1`).bind(schoolCode)
    .first<Omit<SchoolMediaMetadata, "is_cover"> & { is_cover: number }>();
  return item ? { ...item, is_cover: item.is_cover === 1 } : null;
}

export async function saveSchoolMediaMetadata(input: SchoolMediaMetadata) {
  if (!input.file_id || !/^https:\/\//.test(input.image_url)) {
    throw new Error("school_media_requires_imagekit_metadata");
  }
  await ensureSchema();
  const db = getCommunityDatabase();
  const author = input.author_name || input.credit || "";
  const licenseName = input.license_name || input.license || "學校官方公開／JSHS 授權";
  const sourceType = input.source_type || input.source || "official-school-site";
  const licenseUrl = input.license_url || "";
  const articleUrl = input.source_article_url || "";
  const filePageUrl = input.source_file_page_url || "";
  const sourceImageUrl = input.source_image_url || input.image_url;
  const attributionText = input.attribution_text || (author ? `${author} (${licenseName})` : licenseName);
  const modificationNotes = input.modification_notes || "";
  const verificationStatus = input.verification_status || "verified";
  const publicationStatus = input.publication_status || "published";
  const verifiedAt = input.verified_at || input.updated_at || new Date().toISOString();

  await db.prepare(`INSERT INTO school_media_metadata (
    school_code, file_id, storage_provider, image_url, thumbnail_url, alt, source, source_url, license, credit,
    sort_order, is_cover, source_type, source_article_url, source_file_page_url, source_image_url,
    author_name, license_name, license_url, attribution_text, modification_notes,
    verification_status, publication_status, verified_at, updated_by, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT(school_code) DO UPDATE SET
    file_id = excluded.file_id, storage_provider = excluded.storage_provider,
    image_url = excluded.image_url, thumbnail_url = excluded.thumbnail_url, alt = excluded.alt,
    source = excluded.source, source_url = excluded.source_url, license = excluded.license, credit = excluded.credit,
    sort_order = excluded.sort_order, is_cover = excluded.is_cover,
    source_type = excluded.source_type, source_article_url = excluded.source_article_url,
    source_file_page_url = excluded.source_file_page_url, source_image_url = excluded.source_image_url,
    author_name = excluded.author_name, license_name = excluded.license_name,
    license_url = excluded.license_url, attribution_text = excluded.attribution_text,
    modification_notes = excluded.modification_notes, verification_status = excluded.verification_status,
    publication_status = excluded.publication_status, verified_at = excluded.verified_at,
    updated_by = excluded.updated_by, updated_at = excluded.updated_at`)
    .bind(
      input.school_code, input.file_id, input.storage_provider, input.image_url, input.thumbnail_url,
      input.alt, input.source, input.source_url, licenseName, author,
      input.sort_order, input.is_cover ? 1 : 0,
      sourceType, articleUrl, filePageUrl, sourceImageUrl,
      author, licenseName, licenseUrl, attributionText, modificationNotes,
      verificationStatus, publicationStatus, verifiedAt,
      input.updated_by, input.updated_at
    ).run();
}

export async function deleteSchoolMediaMetadata(schoolCode: string) {
  await ensureSchema();
  const db = getCommunityDatabase();
  const result = await db.prepare("DELETE FROM school_media_metadata WHERE school_code = ?").bind(schoolCode).run();
  return (result.meta.changes ?? 0) > 0;
}

export async function listSchoolMediaDrafts() {
  await ensureSchema();
  const result = await getCommunityDatabase().prepare(`SELECT ${SELECT_DRAFT_FIELDS}
    FROM school_media_drafts WHERE status = 'draft' ORDER BY updated_at DESC`).all<SchoolMediaDraft>();
  return result.results ?? [];
}

export async function getSchoolMediaDraft(id: string) {
  await ensureSchema();
  return getCommunityDatabase().prepare(`SELECT ${SELECT_DRAFT_FIELDS}
    FROM school_media_drafts WHERE id = ? LIMIT 1`).bind(id).first<SchoolMediaDraft>();
}

export async function getSchoolMediaDraftForUser(schoolCode: string, adminId: string) {
  await ensureSchema();
  return getCommunityDatabase().prepare(`SELECT ${SELECT_DRAFT_FIELDS}
    FROM school_media_drafts WHERE school_code = ? AND created_by = ? AND status = 'draft' LIMIT 1`)
    .bind(schoolCode, adminId).first<SchoolMediaDraft>();
}

export async function getPendingSchoolMediaDraft(schoolCode: string) {
  await ensureSchema();
  return getCommunityDatabase().prepare(`SELECT ${SELECT_DRAFT_FIELDS}
    FROM school_media_drafts WHERE school_code = ? AND status = 'draft' LIMIT 1`)
    .bind(schoolCode).first<SchoolMediaDraft>();
}

export async function saveSchoolMediaDraft(input: SchoolMediaMetadata & { created_by: string }) {
  await ensureSchema();
  const now = input.updated_at;
  const id = crypto.randomUUID();
  const author = input.author_name || input.credit || "";
  const licenseName = input.license_name || input.license || "學校官方公開／JSHS 授權";
  const sourceType = input.source_type || input.source || "official-school-site";
  const licenseUrl = input.license_url || "";
  const articleUrl = input.source_article_url || "";
  const filePageUrl = input.source_file_page_url || "";
  const sourceImageUrl = input.source_image_url || input.image_url;
  const attributionText = input.attribution_text || (author ? `${author} (${licenseName})` : licenseName);
  const modificationNotes = input.modification_notes || "";
  const verificationStatus = input.verification_status || "pending";
  const publicationStatus = input.publication_status || "draft";
  const verifiedAt = input.verified_at || "";

  await getCommunityDatabase().prepare(`INSERT INTO school_media_drafts (
    id, school_code, file_id, storage_provider, image_url, thumbnail_url, source, source_url, license,
    credit, alt, source_type, source_article_url, source_file_page_url, source_image_url,
    author_name, license_name, license_url, attribution_text, modification_notes,
    verification_status, publication_status, verified_at,
    created_by, updated_by, created_at, updated_at, status
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft')
  ON CONFLICT(school_code, created_by) DO UPDATE SET
    file_id = excluded.file_id, storage_provider = excluded.storage_provider,
    image_url = excluded.image_url, thumbnail_url = excluded.thumbnail_url, source = excluded.source,
    source_url = excluded.source_url, license = excluded.license, credit = excluded.credit, alt = excluded.alt,
    source_type = excluded.source_type, source_article_url = excluded.source_article_url,
    source_file_page_url = excluded.source_file_page_url, source_image_url = excluded.source_image_url,
    author_name = excluded.author_name, license_name = excluded.license_name,
    license_url = excluded.license_url, attribution_text = excluded.attribution_text,
    modification_notes = excluded.modification_notes, verification_status = excluded.verification_status,
    publication_status = excluded.publication_status, verified_at = excluded.verified_at,
    updated_by = excluded.updated_by, updated_at = excluded.updated_at, status = 'draft'`)
    .bind(
      id, input.school_code, input.file_id, input.storage_provider, input.image_url, input.thumbnail_url,
      input.source, input.source_url, licenseName, author, input.alt,
      sourceType, articleUrl, filePageUrl, sourceImageUrl,
      author, licenseName, licenseUrl, attributionText, modificationNotes,
      verificationStatus, publicationStatus, verifiedAt,
      input.created_by, input.updated_by, now, now
    ).run();
  return getSchoolMediaDraftForUser(input.school_code, input.created_by);
}

export async function markSchoolMediaDraftPublished(id: string, adminId: string) {
  await ensureSchema();
  const result = await getCommunityDatabase().prepare(`UPDATE school_media_drafts
    SET status = 'published', updated_by = ?, updated_at = ?
    WHERE id = ? AND status = 'draft'`)
    .bind(adminId, new Date().toISOString(), id).run();
  return (result.meta.changes ?? 0) > 0;
}

export async function deleteSchoolMediaDraft(id: string, adminId?: string) {
  await ensureSchema();
  const result = adminId
    ? await getCommunityDatabase().prepare("DELETE FROM school_media_drafts WHERE id = ? AND created_by = ? AND status = 'draft'").bind(id, adminId).run()
    : await getCommunityDatabase().prepare("DELETE FROM school_media_drafts WHERE id = ? AND status = 'draft'").bind(id).run();
  return (result.meta.changes ?? 0) > 0;
}
