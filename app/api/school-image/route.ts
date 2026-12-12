import cache from "@/content/schools/generated/school-image-cache.json";
import schoolPhotosData from "@/content/schools/generated/school-photos.json" with { type: "json" };
import { getSchoolMediaMetadata } from "@/db/school-media-store";
import { getSchoolSearchIndex, getSchoolSearchEntryByCode, getAllSchoolsSearchIndex } from "@/lib/school-search-index";
import adminSchoolsData from "@/content/schools/generated/admin-schools.json";
import { formatImageKitThumbnail } from "@/lib/imagekit-url";

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code")?.trim() || "";
  if (!/^[A-Za-z0-9]{4,12}$/.test(code)) return Response.json({ ok: false, error: "invalid_school_code" }, { status: 400 });
  const school = (adminSchoolsData as Array<{ code: string; name: string }>).find((s) => s.code === code) ||
    getSchoolSearchEntryByCode(code) ||
    getAllSchoolsSearchIndex().find((entry) => entry.code === code) ||
    getSchoolSearchIndex().find((entry) => entry.code === code);
  if (!school) return Response.json({ ok: false, error: "school_not_found" }, { status: 404 });
  const record = (cache as Record<string, unknown>)[code] || null;
  let override = null;
  try {
    override = await getSchoolMediaMetadata(code);
  } catch {
    // The static resolver remains usable in local preview environments without D1.
  }

  // Fallback to canonical compiled CSV data (data/school_photos.csv) if D1 has no override
  const csvRecord = (schoolPhotosData as { map?: Record<string, {
    schoolCode?: string;
    schoolName?: string;
    imageUrl?: string;
    thumbnailUrl?: string;
    authorName?: string;
    licenseName?: string;
    licenseUrl?: string;
    sourceType?: string;
    sourceArticleUrl?: string;
    sourceFilePageUrl?: string;
    modificationNotes?: string;
    verificationStatus?: string;
    publicationStatus?: string;
    updatedAt?: string;
  }> })?.map?.[code];

  let adminMedia = null;
  if (override) {
    const rawCover = override.storage_provider === "imagekit" && /^https:\/\//.test(override.image_url) ? override.image_url : `/api/school-media?code=${encodeURIComponent(code)}`;
    adminMedia = {
      coverImage: formatImageKitThumbnail(rawCover),
      source: override.source,
      sourceUrl: override.source_url,
      alt: override.alt,
      updatedAt: override.updated_at,
      sourceType: override.source_type || override.source || "official-school-site",
      sourceArticleUrl: override.source_article_url || "",
      sourceFilePageUrl: override.source_file_page_url || "",
      sourceImageUrl: override.source_image_url || override.image_url,
      authorName: override.author_name || override.credit || "",
      licenseName: override.license_name || override.license || "",
      licenseUrl: override.license_url || "",
      attributionText: override.attribution_text || "",
      modificationNotes: override.modification_notes || "",
      verificationStatus: override.verification_status || "verified",
      publicationStatus: override.publication_status || "published",
      verifiedAt: override.verified_at || "",
    };
  } else if (csvRecord && csvRecord.imageUrl) {
    const rawCover = csvRecord.thumbnailUrl || csvRecord.imageUrl;
    adminMedia = {
      coverImage: formatImageKitThumbnail(rawCover),
      source: csvRecord.sourceType || "wikimedia-commons",
      sourceUrl: csvRecord.sourceFilePageUrl || csvRecord.sourceArticleUrl || "",
      alt: csvRecord.schoolName || school.name,
      updatedAt: csvRecord.updatedAt || "",
      sourceType: csvRecord.sourceType || "wikimedia_commons",
      sourceArticleUrl: csvRecord.sourceArticleUrl || "",
      sourceFilePageUrl: csvRecord.sourceFilePageUrl || "",
      sourceImageUrl: csvRecord.imageUrl,
      authorName: csvRecord.authorName || "",
      licenseName: csvRecord.licenseName || "",
      licenseUrl: csvRecord.licenseUrl || "",
      attributionText: `${csvRecord.authorName || ""} · ${csvRecord.licenseName || ""}`,
      modificationNotes: csvRecord.modificationNotes || "",
      verificationStatus: csvRecord.verificationStatus || "verified",
      publicationStatus: csvRecord.publicationStatus || "published",
      verifiedAt: csvRecord.updatedAt || "",
    };
  }

  return Response.json({
    ok: true,
    schoolCode: code,
    image: record,
    adminMedia,
  }, { headers: { "cache-control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400" } });
}
