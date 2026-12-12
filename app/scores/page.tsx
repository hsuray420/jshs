import type { Metadata } from "next";
import { FeatureHero } from "@/components/feature-hero";
import { ScoreFeatureEntry, ScoreFeatureList } from "@/components/score-feature-entry";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = {
  title: "成績分析｜全國國中升學資訊網",
  description: "集中查看會考與免試積分、規則、摘要與資格條件。",
  alternates: { canonical: "/scores" },
};

export default function ScoresPage() {
  return (
    <main className="min-h-screen jshs-page-shell jshs-feature-score">
      <SiteHeader activeHref="/scores" />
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
        title="成績分析"
        illustration="score-calculator"
        status={<span className="sr-only">8 區資料驗證中</span>}
      />
      <ScoreFeatureEntry />
      <ScoreFeatureList area="admission" />
      <SiteFooter />
    </main>
  );
}
