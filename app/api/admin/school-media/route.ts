import { redirect } from "next/navigation";
import {
  consumeAdminRateLimit,
  deleteAdminFile,
  enqueueExternalMediaCleanup,
  createSchoolDataAuditEntries,
} from "../../../../db/admin-store";
import {
  deleteSchoolMediaDraft,
  deleteSchoolMediaMetadata,
  getSchoolMediaDraft,
  getSchoolMediaDraftForUser,
  getSchoolMediaMetadata,
  getPendingSchoolMediaDraft,
  listSchoolMediaMetadata,
  listSchoolMediaDrafts,
  markSchoolMediaDraftPublished,
  saveSchoolMediaDraft,
  saveSchoolMediaMetadata,
  type SchoolMediaDraft,
} from "../../../../db/school-media-store";
import { AdminAuthorizationError, requireAdminRole } from "../../../admin/auth";
import { getSchoolSearchIndex, getSchoolSearchEntryByCode, getAllSchoolsSearchIndex } from "../../../../lib/school-search-index";
import adminSchoolsData from "../../../../content/schools/generated/admin-schools.json";
import { deleteImageKitFile, getImageKitConfig, uploadSchoolImageToImageKit } from "../../../../lib/imagekit-server";
import { assertSameOrigin } from "../../../../lib/admin-security";
import { syncSchoolPhotoToCsv, removeSchoolPhotoFromCsv } from "../../../../lib/school-photo-sync";

export const dynamic = "force-dynamic";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/jpg", "image/pjpeg", "image/png", "image/webp", "image/avif"]);
const SOURCES = new Set([
  "jshs-owned",
  "official-school-site",
  "licensed-public",
  "admin-provided",
  "wikimedia-commons",
  "wikipedia",
]);

function respond(request: Request, statusKey: string, payload?: Record<string, unknown>) {
  if (request.headers.get("accept")?.includes("application/json")) {
    const isSuccess = !statusKey.includes("failed") && !statusKey.includes("invalid") && !statusKey.includes("conflict") && !statusKey.includes("not_configured");
    return Response.json({ ok: isSuccess, status: statusKey, ...payload }, { status: isSuccess ? 200 : 400 });
  }
  return redirect(`/admin?tab=schools&media=${encodeURIComponent(statusKey)}`);
}

export async function GET(_request: Request) {
  try {
    await requireAdminRole("editor");
  } catch {
    return Response.json({ ok: false, error: "admin_role_forbidden" }, { status: 403 });
  }
  try {
    const [items, drafts] = await Promise.all([
      listSchoolMediaMetadata(),
      listSchoolMediaDrafts(),
    ]);
    return Response.json({ ok: true, items, drafts });
  } catch (error) {
    return Response.json({ ok: false, error: error instanceof Error ? error.message : "query_failed" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try { assertSameOrigin(request); } catch { return Response.json({ ok: false, error: "cross_origin_request" }, { status: 403 }); }
  const form = await request.formData();
  const action = clean(form.get("action"), 32);
  let admin;
  try {
    admin = await requireAdminRole(action === "publish-draft" || action === "remove" ? "administrator" : "editor");
  } catch (error) {
    if (error instanceof AdminAuthorizationError) return Response.json({ ok: false, error: "admin_role_forbidden" }, { status: 403 });
    throw error;
  }
  const limit = await consumeAdminRateLimit({ key: `school-media:${admin.user.lineUserId}`, limit: 20, windowSeconds: 60 });
  if (!limit.allowed) return Response.json({ ok: false, error: "rate_limited" }, { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } });

  if (action === "publish-draft") return publishDraft(request, form, admin.user.lineUserId, admin.user.displayName);
  if (action === "discard-draft") return discardDraft(request, form, admin.user.lineUserId, admin.user.displayName, admin.user.role);

  const schoolCode = clean(form.get("school_code"), 12);
  const school = (adminSchoolsData as Array<{ code: string; name: string }>).find((s) => s.code === schoolCode) ||
    getSchoolSearchEntryByCode(schoolCode) ||
    getAllSchoolsSearchIndex().find((entry) => entry.code === schoolCode) ||
    getSchoolSearchIndex().find((entry) => entry.code === schoolCode);
  if (!school) return respond(request, "school_image_invalid_school");

  if (action === "remove") {
    const current = await getSchoolMediaMetadata(schoolCode);
    if (current?.storage_provider === "imagekit") {
      try { await deleteImageKitFile(current.file_id); }
      catch { return respond(request, "school_image_delete_failed"); }
    }
    await deleteSchoolMediaMetadata(schoolCode);
    await removeSchoolPhotoFromCsv(schoolCode);
    if (current?.storage_provider !== "imagekit" && current) await deleteAdminFile(current.file_id);
    if (current) await writeMediaAudit(admin.user.lineUserId, admin.user.displayName, "publish", schoolCode, school.name, current.file_id, "");
    return respond(request, "school_image_removed");
  }

  if (action === "import-wikipedia-photo") {
    return importWikipediaPhoto(request, form, school, admin.user.lineUserId, admin.user.displayName);
  }

  const upload = form.get("image");
  const source = clean(form.get("source"), 40) || "jshs-owned";
  const sourceUrl = clean(form.get("source_url"), 500);
  const license = clean(form.get("license"), 160) || "學校官方公開／JSHS 授權";
  const credit = clean(form.get("credit"), 160);
  const alt = clean(form.get("alt"), 160) || `${school.name}校園圖片`;
  const authorName = clean(form.get("author_name"), 160) || credit || "學校官方";
  const licenseName = clean(form.get("license_name"), 160) || license;
  const licenseUrl = clean(form.get("license_url"), 500);
  const sourceType = clean(form.get("source_type"), 40) || source;
  const sourceArticleUrl = clean(form.get("source_article_url"), 500);
  const sourceFilePageUrl = clean(form.get("source_file_page_url"), 500) || sourceUrl;
  const modificationNotes = clean(form.get("modification_notes"), 300) || "照片依介面卡片規格調適呈現";
  const verificationStatus = (clean(form.get("verification_status"), 30) || "verified") as "verified" | "pending" | "manual_check";

  if (!(upload instanceof File) || !upload.size || upload.size > MAX_IMAGE_BYTES) {
    return respond(request, "school_image_invalid_file");
  }
  const isAllowedType = ALLOWED_TYPES.has(upload.type) || (Boolean(upload.name) && /\.(jpe?g|png|webp|avif)$/i.test(upload.name));
  if (!isAllowedType) {
    return respond(request, "school_image_invalid_file");
  }
  const requiresHttpsUrl = source !== "jshs-owned" && source !== "admin-provided";
  if (!SOURCES.has(source) || !license || (requiresHttpsUrl && sourceUrl && !isHttpsUrl(sourceUrl))) {
    return respond(request, "school_image_invalid_provenance");
  }
  if (!getImageKitConfig()) return respond(request, "school_image_not_configured");
  const pendingDraft = await getPendingSchoolMediaDraft(schoolCode);
  if (pendingDraft && pendingDraft.created_by !== admin.user.lineUserId) {
    return respond(request, "school_image_draft_conflict");
  }

  const previousDraft = await getSchoolMediaDraftForUser(schoolCode, admin.user.lineUserId);
  const createdAt = new Date().toISOString();
  let image;
  try {
    image = await uploadSchoolImageToImageKit({ file: upload, schoolCode });
  } catch {
    return respond(request, "school_image_upload_failed");
  }
  let draft: SchoolMediaDraft | null;
  try {
    draft = await saveSchoolMediaDraft({
      school_code: schoolCode,
      file_id: image.fileId,
      storage_provider: "imagekit",
      image_url: image.url,
      thumbnail_url: image.thumbnailUrl,
      source: source as "jshs-owned" | "official-school-site" | "licensed-public" | "admin-provided" | "wikimedia-commons",
      source_url: sourceUrl,
      license: licenseName,
      credit: authorName,
      alt,
      sort_order: 0,
      is_cover: true,
      source_type: sourceType,
      source_article_url: sourceArticleUrl,
      source_file_page_url: sourceFilePageUrl,
      source_image_url: image.url,
      author_name: authorName,
      license_name: licenseName,
      license_url: licenseUrl,
      attribution_text: `${authorName} · ${licenseName}`,
      modification_notes: modificationNotes,
      verification_status: verificationStatus,
      publication_status: "draft",
      verified_at: createdAt,
      updated_by: admin.user.displayName,
      updated_at: createdAt,
      created_by: admin.user.lineUserId,
    });
  } catch (error) {
    console.error("School image draft persistence failed", error);
    await cleanUpUnpersistedImage(image.fileId, "draft_persist_failed");
    return respond(request, "school_image_draft_failed");
  }
  if (!draft) {
    await cleanUpUnpersistedImage(image.fileId, "draft_persist_failed");
    return respond(request, "school_image_draft_failed");
  }

  // If action is upload-direct or auto-publish is selected, immediately save to school_media_metadata
  const directPublish = action === "upload-direct" || form.get("direct_publish") === "true";
  if (directPublish) {
    try {
      await saveSchoolMediaMetadata({
        school_code: schoolCode,
        file_id: image.fileId,
        storage_provider: "imagekit",
        image_url: image.url,
        thumbnail_url: image.thumbnailUrl,
        source: draft.source,
        source_url: draft.source_url,
        license: draft.license,
        credit: draft.credit,
        alt: draft.alt,
        sort_order: 0,
        is_cover: true,
        source_type: draft.source_type,
        source_article_url: draft.source_article_url,
        source_file_page_url: draft.source_file_page_url,
        source_image_url: draft.source_image_url,
        author_name: draft.author_name,
        license_name: draft.license_name,
        license_url: draft.license_url,
        attribution_text: draft.attribution_text,
        modification_notes: draft.modification_notes,
        verification_status: draft.verification_status,
        publication_status: "published",
        verified_at: createdAt,
        updated_by: admin.user.displayName,
        updated_at: createdAt,
      });
      await markSchoolMediaDraftPublished(draft.id, admin.user.lineUserId);
      await syncSchoolPhotoToCsv({
        school_code: schoolCode,
        school_name: school.name,
        image_url: image.url,
        thumbnail_url: image.thumbnailUrl,
        author_name: draft.author_name || draft.credit || "學校官方",
        license_name: draft.license_name || draft.license || "學校官方公開／JSHS 授權",
        license_url: draft.license_url || "",
        source_type: draft.source_type || "licensed-public",
        source_article_url: draft.source_article_url || "",
        source_file_page_url: draft.source_file_page_url || "",
        modification_notes: draft.modification_notes || "照片依介面卡片規格調適呈現",
        verification_status: draft.verification_status || "verified",
        publication_status: "published",
        updated_at: createdAt,
      });
      await writeMediaAudit(admin.user.lineUserId, admin.user.displayName, "publish", schoolCode, school.name, previousDraft?.file_id || "", image.fileId);
      return respond(request, "school_image_published", { fileId: image.fileId, url: image.url, schoolCode });
    } catch (pubErr) {
      console.error("Direct publish failed, draft preserved", pubErr);
    }
  }

  await writeMediaAudit(admin.user.lineUserId, admin.user.displayName, "draft", schoolCode, school.name, previousDraft?.file_id || "", image.fileId);
  if (previousDraft && previousDraft.file_id !== image.fileId) {
    await cleanUpUnpersistedImage(previousDraft.file_id, "replaced_image_draft");
  }
  return respond(request, "school_image_draft_saved", { fileId: image.fileId, url: image.url, schoolCode });
}

async function publishDraft(request: Request, form: FormData, adminId: string, adminName: string) {
  const draftId = clean(form.get("draft_id"), 80);
  const draft = await getSchoolMediaDraft(draftId);
  if (!draft || draft.status !== "draft") return respond(request, "school_image_draft_missing");
  const school = (adminSchoolsData as Array<{ code: string; name: string }>).find((s) => s.code === draft.school_code) ||
    getSchoolSearchEntryByCode(draft.school_code) ||
    getAllSchoolsSearchIndex().find((entry) => entry.code === draft.school_code) ||
    getSchoolSearchIndex().find((entry) => entry.code === draft.school_code);
  if (!school) return respond(request, "school_image_invalid_school");
  const current = await getSchoolMediaMetadata(draft.school_code);
  const publishedAt = new Date().toISOString();
  await saveSchoolMediaMetadata({
    school_code: draft.school_code,
    file_id: draft.file_id,
    storage_provider: "imagekit",
    image_url: draft.image_url,
    thumbnail_url: draft.thumbnail_url,
    source: draft.source,
    source_url: draft.source_url,
    license: draft.license,
    credit: draft.credit,
    alt: draft.alt,
    sort_order: current?.sort_order ?? 0,
    is_cover: current?.is_cover ?? true,
    updated_by: adminName,
    updated_at: publishedAt,
  });
  await markSchoolMediaDraftPublished(draftId, adminId);
  await syncSchoolPhotoToCsv({
    school_code: draft.school_code,
    school_name: school.name,
    image_url: draft.image_url,
    thumbnail_url: draft.thumbnail_url,
    author_name: draft.author_name || draft.credit || "學校官方",
    license_name: draft.license_name || draft.license || "學校官方公開／JSHS 授權",
    license_url: draft.license_url || "",
    source_type: draft.source_type || "wikimedia-commons",
    source_article_url: draft.source_article_url || "",
    source_file_page_url: draft.source_file_page_url || "",
    modification_notes: draft.modification_notes || "照片依介面卡片規格調適呈現",
    verification_status: draft.verification_status || "verified",
    publication_status: "published",
    updated_at: publishedAt,
  });
  await writeMediaAudit(adminId, adminName, "publish", draft.school_code, school.name, current?.file_id || "", draft.file_id);
  if (current && current.file_id !== draft.file_id) await cleanUpUnpersistedImage(current.file_id, "replaced_published_image");
  return respond(request, "school_image_published", { fileId: draft.file_id, url: draft.image_url, schoolCode: draft.school_code });
}

async function discardDraft(request: Request, form: FormData, adminId: string, adminName: string, role: string) {
  const draftId = clean(form.get("draft_id"), 80);
  const draft = await getSchoolMediaDraft(draftId);
  if (!draft || draft.status !== "draft") return respond(request, "school_image_draft_missing");
  if (draft.created_by !== adminId && role !== "owner" && role !== "administrator") {
    return Response.json({ ok: false, error: "admin_role_forbidden" }, { status: 403 });
  }
  const deleted = await deleteSchoolMediaDraft(draftId, draft.created_by);
  if (!deleted) return respond(request, "school_image_draft_missing");
  const schoolName = (adminSchoolsData as Array<{ code: string; name: string }>).find((s) => s.code === draft.school_code)?.name ||
    getSchoolSearchEntryByCode(draft.school_code)?.name ||
    getSchoolSearchIndex().find((entry) => entry.code === draft.school_code)?.name ||
    draft.school_code;
  await writeMediaAudit(adminId, adminName, "draft", draft.school_code, schoolName, draft.file_id, "", "draft_discarded");
  await cleanUpUnpersistedImage(draft.file_id, "discarded_image_draft");
  return respond(request, "school_image_draft_discarded", { draftId });
}

async function importWikipediaPhoto(
  request: Request,
  form: FormData,
  school: { code: string; name: string },
  adminId: string,
  adminName: string
) {
  const sourceImageUrl = clean(form.get("source_image_url"), 600);
  const sourceFilePageUrl = clean(form.get("source_file_page_url"), 600);
  const sourceArticleUrl = clean(form.get("source_article_url"), 600);
  const authorName = clean(form.get("author_name"), 160) || "維基共享資源貢獻者";
  const licenseName = clean(form.get("license_name"), 160) || "CC BY-SA 4.0";
  const licenseUrl = clean(form.get("license_url"), 600);
  const description = clean(form.get("description"), 300) || `${school.name}校園實景照片`;
  const directPublish = form.get("direct_publish") === "true";

  if (!isHttpsUrl(sourceImageUrl)) {
    return respond(request, "school_image_invalid_file");
  }

  const previousDraft = await getSchoolMediaDraftForUser(school.code, adminId);
  const current = await getSchoolMediaMetadata(school.code);
  const createdAt = new Date().toISOString();

  let fileId = `${school.code}-wiki-${Date.now()}`;
  let imageUrl = sourceImageUrl;
  let thumbnailUrl = sourceImageUrl;
  let storageProvider: "imagekit" | "wikimedia" = "wikimedia";

  // If ImageKit is configured, proxy upload to ImageKit
  if (getImageKitConfig()) {
    try {
      const imgRes = await fetch(sourceImageUrl, {
        headers: { "User-Agent": "JSHS-SchoolMediaBot/1.0" },
        signal: AbortSignal.timeout(10000),
      });
      if (imgRes.ok) {
        const blob = await imgRes.blob();
        const file = new File([blob], `${school.code}-wikipedia.jpg`, { type: blob.type || "image/jpeg" });
        const uploaded = await uploadSchoolImageToImageKit({ file, schoolCode: school.code });
        fileId = uploaded.fileId;
        imageUrl = uploaded.url;
        thumbnailUrl = uploaded.thumbnailUrl;
        storageProvider = "imagekit";
      }
    } catch (err) {
      console.warn("ImageKit proxy upload failed, using direct verified Wikimedia URL:", err);
    }
  }

  const metadataPayload = {
    school_code: school.code,
    file_id: fileId,
    storage_provider: storageProvider,
    image_url: imageUrl,
    thumbnail_url: thumbnailUrl,
    source: "wikimedia-commons" as const,
    source_url: sourceFilePageUrl,
    license: licenseName,
    credit: authorName,
    alt: description,
    sort_order: 0,
    is_cover: true,
    source_type: "wikimedia_commons",
    source_article_url: sourceArticleUrl,
    source_file_page_url: sourceFilePageUrl,
    source_image_url: sourceImageUrl,
    author_name: authorName,
    license_name: licenseName,
    license_url: licenseUrl,
    attribution_text: `${authorName} · ${licenseName} · 維基共享資源`,
    modification_notes: "照片尺寸依介面卡片規格調適呈現，未進行實質改作",
    verification_status: "verified" as const,
    publication_status: directPublish ? ("published" as const) : ("draft" as const),
    verified_at: createdAt,
    updated_by: adminName,
    updated_at: createdAt,
  };

  const draft = await saveSchoolMediaDraft({
    ...metadataPayload,
    created_by: adminId,
  });

  if (!draft) return respond(request, "school_image_draft_failed");

  if (directPublish) {
    await saveSchoolMediaMetadata(metadataPayload);
    await markSchoolMediaDraftPublished(draft.id, adminId);
    await syncSchoolPhotoToCsv({
      school_code: school.code,
      school_name: school.name,
      image_url: imageUrl,
      thumbnail_url: thumbnailUrl,
      author_name: authorName,
      license_name: licenseName,
      license_url: licenseUrl,
      source_type: "wikimedia-commons",
      source_article_url: sourceArticleUrl,
      source_file_page_url: sourceFilePageUrl,
      modification_notes: "照片尺寸依介面卡片規格調適呈現，未進行實質改作",
      verification_status: "verified",
      publication_status: "published",
      updated_at: createdAt,
    });
    await writeMediaAudit(adminId, adminName, "publish", school.code, school.name, current?.file_id || "", fileId);
    return respond(request, "school_image_published", { fileId, url: imageUrl, schoolCode: school.code });
  }

  await writeMediaAudit(adminId, adminName, "draft", school.code, school.name, previousDraft?.file_id || "", fileId);
  return respond(request, "school_image_draft_saved", { fileId, url: imageUrl, schoolCode: school.code });
}

async function writeMediaAudit(adminId: string, adminName: string, action: "draft" | "publish", schoolCode: string, schoolName: string, oldFileId: string, newFileId: string, errorMessage = "") {
  await createSchoolDataAuditEntries([{
    admin_id: adminId,
    admin_name: adminName,
    action,
    status: errorMessage ? "failed" : "success",
    school_code: schoolCode,
    school_name: schoolName,
    region_code: "media",
    source_file: "ImageKit metadata",
    field: "校園圖片",
    old_value: oldFileId,
    new_value: newFileId,
    commit_sha: "",
    error_message: errorMessage,
  }]);
}

async function cleanUpUnpersistedImage(fileId: string, reason: string) {
  try { await deleteImageKitFile(fileId); }
  catch (error) {
    console.error("ImageKit cleanup failed", error);
    await enqueueExternalMediaCleanup({ provider: "imagekit", fileId, error: reason });
  }
}

function clean(value: FormDataEntryValue | null, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function isHttpsUrl(value: string) {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}





