import type { Metadata } from "next";
import { PlannerModeWorkspace } from "@/components/planner-mode-workspace";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getMemberSession } from "@/lib/member-auth";
import { getPlannerSchools } from "@/lib/planner-data";
import { FeatureHero } from "@/components/feature-hero";

export const metadata: Metadata = { title: "自選排序志願｜全國國中升學資訊網", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default async function CustomPlannerPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const district = typeof params.district === "string" ? params.district : undefined;
  const scoreValue = typeof params.score === "string" ? Number(params.score) : NaN;
  const score = Number.isFinite(scoreValue) && scoreValue >= 0 ? scoreValue : undefined;
  return (
    <main className="min-h-screen jshs-page-shell jshs-feature-planner sp-page">
      <SiteHeader activeHref="/planner" />
      <div className="sp-container">
        <header className="sp-header">
          <div className="sp-header-inner">
            <p className="sp-eyebrow">我的志願 · 模擬志願選填</p>
            <h1 className="sp-title">模擬志願選填</h1>
            <p className="sp-description">搜尋學校、調整順序；登入 LINE 後再儲存、建立版本並進行規則健檢。</p>
          </div>
        </header>
        <div className="sp-content">
          <FeatureHero theme="planner" eyebrow="我的志願" title="模擬志願選填" description="搜尋學校、調整順序；登入 LINE 後再儲存、建立版本並進行規則健檢。" illustration="planner" />
          <PlannerModeWorkspace mode="custom" schools={getPlannerSchools()} isMember={Boolean(await getMemberSession())} initialDistrict={district} initialScore={score} />
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
