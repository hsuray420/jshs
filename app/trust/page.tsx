import type { Metadata } from "next";
import Link from "next/link";
import { FeatureHero } from "@/components/feature-hero";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SourceBadge } from "@/components/source-badge";
import { SERVICE_YEAR, SOURCE_ACADEMIC_YEAR, VERIFICATION_STATUS } from "@/lib/trust";

export const metadata: Metadata = { title: "資料與信任｜全國國中升學資訊網", description: "查看本平台的資料來源、更新狀態、試算方法、版本與更正機制。", alternates: { canonical: "/trust" } };

const sections = [
  ["sources", "資料來源", "查看官方來源、本站整理方式，以及官方、計算、推估與社群資料的界線。"],
  ["status", "資料更新狀態", "查看最後更新、最後校核、資料年度、服務年度與 116 公告狀態。"],
  ["progress", "15 區建置進度", "查看各區規則、學校、時程與規劃能力的實際狀態。"],
  ["methodology", "試算與分析方法", "說明規則資料、試算引擎、推薦分層與推估限制。"],
  ["versions", "資料版本紀錄", "查看目前資料版本、來源更新與規則校核事件。"],
  ["report", "錯誤回報", "回報學校、科別、名額、規則、日期、來源或功能問題。"],
  ["credibility", "平台可信度說明", "了解本平台的角色、校核方式、官方界線與更正機制。"],
  ["about", "關於本站", "了解我們為什麼做這個平台、資料從哪裡來，以及誰負責維護。"],
  ["sponsor", "贊助與編輯獨立", "查看支持方式、經費用途與不影響內容判斷的原則。"],
  ["updates", "資料更新紀錄", "查看網站有人維護的證據，以及最近發生的資料與功能更新。"],
] as const;

export default function TrustPage() {
  return (
    <main className="min-h-screen jshs-page-shell">
      <SiteHeader activeHref="/trust" />
      <FeatureHero theme="trust" eyebrow="資料與信任" title="資料與信任" description="查看來源、年度、更新狀態與可使用範圍；正式權益仍以官方公告為準。" illustration="trust" />
      <TrustStatus />
      <section className="jshs-trust-grid">
        {sections.map(([slug, title, body]) => (
          <Link key={slug} href={`/trust/${slug}`} className="jshs-trust-card">
            <span className="jshs-chip jshs-badge-outline">信任說明</span>
            <h2 className="mt-3 text-lg">{title}</h2>
            <p className="mt-2 text-sm leading-6 jshs-muted-copy">{body}</p>
            <span className="mt-4 block text-sm font-semibold text-[var(--brand-primary)]">前往說明 →</span>
          </Link>
        ))}
      </section>
      <SiteFooter />
    </main>
  );
}

function TrustStatus() {
  return <section className="mx-auto w-[min(1120px,calc(100%-32px))] pt-8"><div className="grid gap-3 md:grid-cols-3"><article className="p-5 jshs-surface-card"><SourceBadge sourceType="jshs_curated" /><h2 className="mt-3 text-lg">{SERVICE_YEAR} 服務年度</h2><p className="mt-2 text-sm leading-6 jshs-muted-copy">目前狀態：{VERIFICATION_STATUS === "awaiting_116_official_release" ? "116 正式規則待公告" : "已校核"}。</p></article><article className="p-5 jshs-surface-card"><SourceBadge sourceType="official_based_calculation" /><h2 className="mt-3 text-lg">規則來源年度</h2><p className="mt-2 text-sm leading-6 jshs-muted-copy">目前試算暫依 {SOURCE_ACADEMIC_YEAR} 學年度官方規則，不將來源年度改寫成 116。</p></article><article className="p-5 jshs-surface-card"><SourceBadge sourceType="jshs_estimated" /><h2 className="mt-3 text-lg">15 區資料狀態</h2><p className="mt-2 text-sm leading-6 jshs-muted-copy">每個就學區的能力與來源限制，都可在建置進度中查看。</p></article></div><div className="mt-4 flex flex-wrap gap-3" aria-label="資料狀態定義"><span className="jshs-chip jshs-badge-outline" style={{ borderColor: "var(--success)", color: "var(--success-on-tint)" }}>官方確認</span><span className="jshs-chip jshs-badge-outline" style={{ borderColor: "var(--warning)", color: "var(--warning-on-tint)" }}>多來源整理</span><span className="jshs-chip jshs-badge-outline" style={{ borderColor: "var(--brand-primary)", color: "var(--brand-on-tint)" }}>使用者提供</span><span className="jshs-chip jshs-badge-outline" style={{ borderColor: "var(--border-light)", color: "var(--text-tertiary)" }}>尚待確認</span></div></section>;
}
