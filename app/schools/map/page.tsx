import type { Metadata } from "next";
import { SchoolMapExplorer } from "@/components/school-map-explorer";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getAllSchoolsSearchIndex } from "@/lib/school-search-index";
import { getEffectiveRegionStatuses } from "@/db/admin-store";
import registry from "@/content/schools/region-registry.json";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "學校地圖｜全國國中升學資訊網",
  description: "依就學區探索有來源紀錄、已核對座標的學校位置。",
  alternates: { canonical: "/schools/map" },
};

export default async function SchoolMapRoute({
  searchParams,
}: {
  searchParams: Promise<{ district?: string }>;
}) {
  const [params, d1Overrides] = await Promise.all([
    searchParams,
    getEffectiveRegionStatuses(),
  ]);

  const initialRegionStatuses: Record<string, "available" | "verifying"> = {};
  for (const r of registry.regions) {
    if (r.schoolDataStatus === "available" || r.schoolDataStatus === "verifying") {
      initialRegionStatuses[r.id] = r.schoolDataStatus as "available" | "verifying";
    }
  }
  for (const [id, status] of Object.entries(d1Overrides)) {
    initialRegionStatuses[id] = status;
  }

  const schools = getAllSchoolsSearchIndex();

  return (
    <main className="min-h-screen jshs-page-shell jshs-feature-school sp-page">
      <SiteHeader activeHref="/schools" />
      <div className="sp-container">
        <header className="sp-header">
          <div className="sp-header-inner">
            <p className="sp-eyebrow">找學校 · 學校地圖</p>
            <h1 className="sp-title">學校地圖</h1>
            <p className="sp-description">依就學區探索有來源紀錄、已核對座標的學校位置。地圖資料來自 OpenStreetMap。</p>
          </div>
        </header>
        <div className="sp-content">
          <SchoolMapExplorer
            initialDistrict={params.district}
            initialRegionStatuses={initialRegionStatuses}
            schools={schools}
          />
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
