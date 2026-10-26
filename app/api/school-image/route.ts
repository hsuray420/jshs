import cache from "@/content/schools/generated/school-image-cache.json";
import { getSchoolMediaMetadata } from "@/db/school-media-store";
import { getSchoolSearchIndex } from "@/lib/school-search-index";

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code")?.trim() || "";
  if (!/^[A-Za-z0-9]{4,12}$/.test(code)) return Response.json({ ok: false, error: "invalid_school_code" }, { status: 400 });
  const school = getSchoolSearchIndex().find((entry) => entry.code === code);
  if (!school) return Response.json({ ok: false, error: "school_not_found" }, { status: 404 });
  const record = (cache as Record<string, unknown>)[code] || null;
  let override = null;
  try {
    override = await getSchoolMediaMetadata(code);
  } catch {
    // The static resolver remains usable in local preview environments without D1.
  }
  return Response.json({
    ok: true,
    schoolCode: code,
    image: record,
    adminMedia: override ? {
      coverImage: override.storage_provider === "imagekit" && /^https:\/\//.test(override.image_url) ? override.image_url : `/api/school-media?code=${encodeURIComponent(code)}`,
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
    } : null,
  }, { headers: { "cache-control": "public, max-age=60, s-maxage=300, stale-while-revalidate=3600" } });
}
