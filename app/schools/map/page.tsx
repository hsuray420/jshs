import type { Metadata } from "next";
import { SchoolMapExplorer } from "@/components/school-map-explorer";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getAllSchoolsSearchIndex } from "@/lib/school-search-index";
import { listSiteSettings } from "@/db/admin-store";
import registry from "@/content/schools/region-registry.json";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "學校地圖｜全國國中升學資訊網",
  description: "依就學區探索有來源紀錄、已核對座標的學校位置。",
  alternates: { canonical: "/schools/map" },
};

export default async function SchoolRoute({
  searchParams,
}: {
  searchParams: Promise<{ district?: string }>;
}) {
  const [params, siteSettings] = await Promise.all([
    searchParams,
    listSiteSettings().catch(() => []),
  ]);

  const initialRegionStatuses: Record<string, "available" | "verifying"> = {};
  for (const r of registry.regions) {
    if (r.schoolDataStatus === "available" || r.schoolDataStatus === "verifying") {
      initialRegionStatuses[r.id] = r.schoolDataStatus as "available" | "verifying";
    }
  }
  for (const s of siteSettings) {
    if (s.key.startsWith("region_status_")) {
      const id = s.key.replace("region_status_", "");
      if (s.value === "available" || s.value === "verifying") {
        initialRegionStatuses[id] = s.value;
      }
    }
  }

  const schools = getAllSchoolsSearchIndex();

  return (
    <main className="min-h-screen jshs-page-shell jshs-feature-school">
      <SiteHeader activeHref="/schools" />
      <SchoolMapExplorer
        initialDistrict={params.district}
        initialRegionStatuses={initialRegionStatuses}
        schools={schools}
      />
      <SiteFooter />
    </main>
  );
}
