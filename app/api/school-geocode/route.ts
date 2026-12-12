import { getSchoolCoordinate } from "@/lib/school-geocode";
import { getDynamicRegionRegistry } from "@/lib/region-registry";
import { getAllSchoolsSearchIndex, getSchoolSearchIndex } from "@/lib/school-search-index";
import { getEffectiveRegionStatuses } from "@/db/admin-store";

export const dynamic = "force-dynamic";

/** School coordinates are pre-verified against the authoritative entity address. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const district = params.get("district")?.trim() || "";
  const code = params.get("code")?.trim() || "";
  if (params.has("q")) {
    return Response.json(
      { ok: false, error: "live_geocoding_unavailable", message: "請使用 Google 地圖路線試算。" },
      { status: 422 }
    );
  }

  const overrides = await getEffectiveRegionStatuses();
  const regions = getDynamicRegionRegistry(overrides);
  const region = regions.find((item) => item.id === district || item.name === district);

  if (region && region.schoolDataStatus !== "available") {
    return Response.json(
      {
        ok: false,
        status: region.schoolDataStatus,
        region: { id: region.id, name: region.name },
        message: "此區資料驗證中，學校資料查詢尚未開放。",
      },
      { status: 409 }
    );
  }

  const allSchools = getAllSchoolsSearchIndex();
  const schools = (allSchools && allSchools.length > 0 ? allSchools : getSchoolSearchIndex()).filter(
    (s) =>
      (!district ||
        s.admissionDistricts.some((d) => d.includes(district) || d === region?.name)) &&
      (!code || s.code === code)
  );

  if ((district || code) && !schools.length) {
    return Response.json({ ok: false, error: "school_or_district_not_found" }, { status: 404 });
  }

  const coordinates = Object.fromEntries(
    schools.flatMap((s) => {
      const coordinate = getSchoolCoordinate(s.code, s.address);
      return coordinate ? [[s.code, coordinate]] : [];
    })
  );

  return Response.json(
    { ok: true, coordinates, matched: Object.keys(coordinates).length, total: schools.length },
    { headers: { "cache-control": "public, max-age=60" } }
  );
}
