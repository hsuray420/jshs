import type { Metadata } from "next";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { FeatureHero } from "@/components/feature-hero";
import { GuideKnowledgeCenter } from "@/components/guide-knowledge-center";
import guideNavigation from "@/content/guide/navigation.json";
import { getPublishedGuideArticles } from "@/lib/guide-center-server";

export const guideSections = guideNavigation.sections;

export const metadata: Metadata = {
  title: "升學指南｜全國國中升學資訊網",
  description: "從升學入門、志願與積分、特殊入學與資格、升學百科到生涯探索，建立升學判斷。",
  alternates: { canonical: "/knowledge" },
};

export default async function KnowledgePage() {
  const articles = await getPublishedGuideArticles();
  return (
    <main className="min-h-screen jshs-page-shell sp-page">
      <SiteHeader activeHref="/knowledge" />
      <div className="sp-container">
        <header className="sp-header">
          <div className="sp-header-inner">
            <p className="sp-eyebrow">升學指南</p>
            <h1 className="sp-title">升學指南</h1>
            <p className="sp-description">白話理解制度與探索方向；精確規則與官方公告仍可回到對應功能核對。</p>
            <div className="mt-4 flex flex-wrap gap-2 text-sm font-bold text-[var(--text-secondary)]">
              <span>升學入門</span><span>·</span><span>志願與積分</span><span>·</span><span>特殊入學與資格</span><span>·</span><span>升學百科</span><span>·</span><span>生涯探索</span><span>·</span><span>升學動態</span>
            </div>
          </div>
        </header>
        <div className="sp-content">
          <FeatureHero theme="guide" eyebrow="升學指南" title="升學指南" description="白話理解制度與探索方向；精確規則與官方公告仍可回到對應功能核對。" illustration="guide" />
          <GuideKnowledgeCenter backendArticles={articles} />
        </div>
      </div>
      <SiteFooter />
    </main>
  );
}
