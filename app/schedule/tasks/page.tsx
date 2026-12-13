import type { Metadata } from "next";
import { ScheduleWorkspace } from "@/components/schedule-workspace";
import { DistrictGate } from "@/components/district-gate";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { FeatureHero } from "@/components/feature-hero";

export const metadata: Metadata = { title: "我的待辦｜升學日程｜全國國中升學資訊網", alternates: { canonical: "/schedule/tasks" }, robots: { index: false, follow: false } };
export default function ScheduleTasksPage() { return <main className="min-h-screen jshs-page-shell sp-page"><SiteHeader activeHref="/schedule" /><div className="sp-container"><header className="sp-header"><div className="sp-header-inner"><p className="sp-eyebrow">升學日程 · 我的待辦</p><h1 className="sp-title">我的待辦</h1><p className="sp-description">在同一個清單追蹤系統建議與自己的準備事項。</p></div></header><div className="sp-content sp-schedule-page"><DistrictGate><ScheduleWorkspace view="tasks" /></DistrictGate></div></div><SiteFooter /></main>; }
