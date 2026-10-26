import { requireAdminRole } from "@/app/admin/auth";
import { getSchoolSearchEntryByCode, getAllSchoolsSearchIndex } from "@/lib/school-search-index";
import { searchWikipediaSchoolPhotos, type WikipediaSearchResult } from "@/lib/wikipedia-media";
import adminSchoolsData from "@/content/schools/generated/admin-schools.json";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await requireAdminRole("editor");
  } catch {
    return Response.json({ ok: false, error: "admin_role_forbidden" }, { status: 403 });
  }

  let body: { schoolCode?: string; schoolCodes?: string[] };
  try {
    body = (await request.json()) as { schoolCode?: string; schoolCodes?: string[] };
  } catch {
    return Response.json({ ok: false, error: "invalid_json_payload" }, { status: 400 });
  }

  const codesToSearch = Array.isArray(body.schoolCodes)
    ? body.schoolCodes.filter((c) => typeof c === "string" && c.trim())
    : typeof body.schoolCode === "string" && body.schoolCode.trim()
    ? [body.schoolCode.trim()]
    : [];

  if (codesToSearch.length === 0) {
    return Response.json({ ok: false, error: "missing_school_code" }, { status: 400 });
  }

  // Cap batch query at 20 schools to prevent timeouts
  const cappedCodes = codesToSearch.slice(0, 20);

  const results: WikipediaSearchResult[] = [];

  for (const code of cappedCodes) {
    const adminSchool = (adminSchoolsData as Array<{ code: string; name: string; city?: string; area?: string }>).find((s) => s.code === code);
    const searchSchool = getSchoolSearchEntryByCode(code) || getAllSchoolsSearchIndex().find((s) => s.code === code);
    const school = adminSchool || searchSchool;
    if (!school) {
      results.push({
        schoolCode: code,
        schoolName: code,
        city: "",
        articleTitle: null,
        articleUrl: null,
        articlePageId: null,
        articleSnippet: null,
        matchVerified: false,
        matchConfidence: "none",
        matchReason: "找不到該學校代碼",
        status: "error",
        errorMessage: "學校代碼不存在於索引中",
        candidateImages: [],
        searchedAt: new Date().toISOString(),
      });
      continue;
    }

    try {
      const res = await searchWikipediaSchoolPhotos({
        code: school.code,
        name: school.name,
        city: school.city,
        area: school.area,
      });
      results.push(res);
    } catch (err) {
      results.push({
        schoolCode: school.code,
        schoolName: school.name,
        city: school.city || "",
        articleTitle: null,
        articleUrl: null,
        articlePageId: null,
        articleSnippet: null,
        matchVerified: false,
        matchConfidence: "none",
        matchReason: "搜尋連線逾時或 API 異常",
        status: "error",
        errorMessage: err instanceof Error ? err.message : "搜尋失敗",
        candidateImages: [],
        searchedAt: new Date().toISOString(),
      });
    }
  }

  return Response.json({
    ok: true,
    count: results.length,
    results,
  });
}
