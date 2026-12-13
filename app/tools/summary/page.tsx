import type { Metadata } from "next";
import { ScoreSummaryWorkspace } from "@/components/score-workspaces";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getMemberSession } from "@/lib/member-auth";
import { FeatureHero } from "@/components/feature-hero";

export const metadata: Metadata = { title: "個人積分摘要｜全國國中升學資訊網", alternates: { canonical: "/tools/summary" }, robots: { index: false, follow: false } };
export default async function ScoreSummaryPage() { return <main className="min-h-screen jshs-page-shell sp-page"><SiteHeader activeHref="/scores" /><div className="sc-calculator-shell"><FeatureHero theme="analytics" eyebrow="成績分析" title="個人積分摘要" description="保留就學區、年度與規則來源，方便下一步選填前再次確認。" illustration="score-summary" /><div className="sc-district-section"><ScoreSummaryWorkspace isMember={Boolean(await getMemberSession())} /></div></div><SiteFooter /></main>; }
