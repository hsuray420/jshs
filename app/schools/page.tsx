import type { Metadata } from "next";
import { SchoolExplorer } from "@/components/school-explorer";
import { SiteHeader } from "@/components/site-header";
import { getAllSchoolsSearchIndex } from "@/lib/school-search-index";
import { listSiteSettings } from "@/db/admin-store";
import registry from "@/content/schools/region-registry.json";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "全國高中職查詢｜全國國中升學資訊網",
  description: "依學校正式公開資料，搜尋全國高中、高職、綜高與進修部的招生科別、課程、交通與住宿資訊。",
  alternates: { canonical: "/schools" },
};

export default async function SchoolsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; district?: string }>;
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
      <SchoolExplorer
        schools={schools}
        initialFilters={{ query: params.q || "", district: params.district }}
        initialRegionStatuses={initialRegionStatuses}
      />
    </main>
  );
}
