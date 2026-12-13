import type { Metadata } from "next";
import { AdmissionCalculator } from "@/components/admission-calculator";
import { DistrictGate } from "@/components/district-gate";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { FeatureHero } from "@/components/feature-hero";
import { isAdmissionDistrict, type AdmissionDistrict } from "@/lib/admission-score";
import { getMemberSession } from "@/lib/member-auth";

const title = "成績積分試算｜116 學年度積分試算";
const description = "依就學區規則完成 116 學年度積分試算，查看同分比序資料並把結果帶到我的志願。";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/tools" },
  openGraph: { type: "website", locale: "zh_TW", url: "/tools", siteName: "全國國中升學資訊網", title, description },
};

export default async function ToolsPage({ searchParams }: { searchParams: Promise<{ district?: string }> }) {
  const params = await searchParams;
  const initialDistrict: AdmissionDistrict | undefined = params.district && isAdmissionDistrict(params.district) ? params.district : undefined;
  return (
    <main className="min-h-screen jshs-page-shell jshs-feature-score sp-page">
      <SiteHeader activeHref="/scores" />
      <div className="sc-calculator-shell">
        <FeatureHero theme="analytics"
          eyebrow="成績分析"
          icon={
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-700 shrink-0" aria-hidden="true">
              <rect width="16" height="20" x="4" y="2" rx="2" />
              <line x1="8" x2="16" y1="6" y2="6" />
              <line x1="16" x2="16" y1="14" />
              <path d="M16 10h.01M12 10h.01M8 10h.01M12 14h.01M8 14h.01M12 18h.01M8 18h.01" />
            </svg>
          }
          title="免試入學積分試算"
          illustration="score-calculator"
          status={<span className="sr-only">8 區資料驗證中</span>}
        />
        <div className="sc-district-section">
          <DistrictGate initialDistrict={params.district}>
            <AdmissionCalculator initialDistrict={initialDistrict} isMember={Boolean(await getMemberSession())} />
          </DistrictGate>
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
