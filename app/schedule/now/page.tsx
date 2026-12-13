import type { Metadata } from "next";
import { ScheduleWorkspace } from "@/components/schedule-workspace";
import { DistrictGate } from "@/components/district-gate";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { FeatureHero } from "@/components/feature-hero";

export const metadata: Metadata = { title: "現在該做什麼｜升學日程｜全國國中升學資訊網", alternates: { canonical: "/schedule/now" } };
export default function ScheduleNowPage() { return <main className="min-h-screen jshs-page-shell sp-page"><SiteHeader activeHref="/schedule" /><div className="sp-container"><header className="sp-header"><div className="sp-header-inner"><p className="sp-eyebrow">升學日程 · 現在該做什麼</p><h1 className="sp-title">現在該做什麼</h1><p className="sp-description">把時程、資料狀態與你的準備進度放在一起看。</p></div></header><div className="sp-content sp-schedule-page"><DistrictGate><ScheduleWorkspace view="now" /></DistrictGate></div></div><SiteFooter /></main>; }
