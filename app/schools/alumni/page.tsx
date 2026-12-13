import type { Metadata } from "next";
import { SchoolAlumniExplorer } from "@/components/school-alumni-explorer";
import { DistrictGate } from "@/components/district-gate";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { schoolDistrictOptions } from "@/lib/school-districts";

export const metadata: Metadata = {
  title: "學長姐分享｜找學校｜全國國中升學資訊網",
  description: "依學校與就學區查看社群分享；內容不代表校方立場。",
  alternates: { canonical: "/schools/alumni" },
};

export default async function AlumniRoute({
  searchParams,
}: {
  searchParams: Promise<{ district?: string; schoolCode?: string }>;
}) {
  const params = await searchParams;
  return (
    <main className="min-h-screen jshs-page-shell jshs-feature-school sp-page">
      <SiteHeader activeHref="/schools" />
      <div className="sp-container">
        <header className="sp-header">
          <div className="sp-header-inner">
            <p className="sp-eyebrow">找學校 · 學長姐分享</p>
            <h1 className="sp-title">學長姐分享</h1>
            <p className="sp-description">依學校與就學區查看社群分享；內容不代表校方立場，非官方錄取資料。</p>
          </div>
        </header>
        <div className="sp-content">
          <DistrictGate initialDistrict={params.district}>
            <SchoolAlumniExplorer
              districtOptions={schoolDistrictOptions}
              initialDistrict={params.district}
              initialSchoolCode={params.schoolCode}
            />
          </DistrictGate>
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
