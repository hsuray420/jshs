import type { Metadata } from "next";
import { AdmissionHistoryExplorer } from "@/components/admission-history-explorer";
import { DistrictGate } from "@/components/district-gate";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { schoolDistrictOptions } from "@/lib/school-districts";

export const metadata: Metadata = {
  title: "歷年錄取參考｜找學校｜全國國中升學資訊網",
  description: "查看不同年度、學校與科別的錄取參考資料，並保留資料來源與樣本限制。",
  alternates: { canonical: "/schools/history" },
};

export default async function SchoolHistoryRoute({
  searchParams,
}: {
  searchParams: Promise<{ district?: string }>;
}) {
  const params = await searchParams;
  return (
    <main className="min-h-screen jshs-page-shell jshs-feature-school sp-page">
      <SiteHeader activeHref="/schools" />
      <div className="sp-container">
        <header className="sp-header">
          <div className="sp-header-inner">
            <p className="sp-eyebrow">找學校 · 歷年錄取</p>
            <h1 className="sp-title">歷年錄取參考</h1>
            <p className="sp-description">查看不同年度、學校與科別的錄取參考資料，並保留資料來源與樣本限制。</p>
          </div>
        </header>
        <div className="sp-content">
          <DistrictGate initialDistrict={params.district}>
            <AdmissionHistoryExplorer
              districtOptions={schoolDistrictOptions}
              initialDistrict={params.district}
            />
          </DistrictGate>
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
