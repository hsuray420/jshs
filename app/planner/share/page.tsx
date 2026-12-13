import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { PlannerShare } from "@/components/planner-share";

export const metadata: Metadata = { title: "升學規劃分享｜全國國中升學資訊網", description: "只讀的升學規劃摘要，不建立公開搜尋頁面。", robots: { index: false, follow: false } };

export default function PlannerSharePage() {
  return (
    <main className="min-h-screen jshs-page-shell sp-page">
      <SiteHeader activeHref="/planner" />
      <div className="sp-container">
        <header className="sp-header">
          <div className="sp-header-inner">
            <p className="sp-eyebrow">我的志願 · 分享</p>
            <h1 className="sp-title">升學規劃分享</h1>
            <p className="sp-description">只讀的升學規劃摘要，不建立公開搜尋頁面。</p>
          </div>
        </header>
        <div className="sp-content">
          <PlannerShare />
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
