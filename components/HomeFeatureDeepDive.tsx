"use client";

import Link from "next/link";
import { SiteIcon } from "@/components/site-icons";

const deepDiveStrips = [
  {
    id: "analytics",
    label: "會考落點與試算",
    description: "五科等級即時試算免試積分",
    icon: "calculator",
    theme: "analytics",
    cta: { label: "立即試算會考積分", href: "/scores/admission" },
    highlights: [
      { label: "免試積分試算", href: "/scores/admission" },
      { label: "模考分數轉換", href: "/scores/mock/calculator" },
    ],
    visual: "gauge",
  },
  {
    id: "planner",
    label: "我的志願 · 智能排序",
    description: "拖曳排序 1~30 志願，檢測風險與機率",
    icon: "planner",
    theme: "planner",
    cta: { label: "開始模擬選填", href: "/planner/custom" },
    highlights: [
      { label: "模擬志願選填", href: "/planner/custom" },
      { label: "探索推薦志願", href: "/planner/recommend" },
    ],
    visual: "rank-cards",
  },
  {
    id: "schedule",
    label: "升學日程與指南",
    description: "116 學年度完整升學時程與指南",
    icon: "calendar",
    theme: "schedule",
    cta: { label: "查看重要時程", href: "/schedule/timeline" },
    highlights: [
      { label: "重要時程總覽", href: "/schedule/timeline" },
      { label: "現在該做什麼", href: "/schedule/now" },
    ],
    visual: "calendar",
  },
] as const;

export function HomeFeatureDeepDive() {
  return (
    <section className="jshs-home-feature-deep-dive" aria-labelledby="feature-deep-dive-title">
      <div className="jshs-v2-container">
        <div className="jshs-home-section-heading">
          <div>
            <p className="jshs-home-section-label"><span aria-hidden="true" />深度功能體驗</p>
            <h2 id="feature-deep-dive-title">三大核心工具，一次滿足你的升學決策</h2>
            <p>從分數試算到志願排序，再到時程掌控，每個工具都經過國三學生與輔導老師實測優化。</p>
          </div>
        </div>

        <div className="jshs-feature-strip-grid" role="list">
          {deepDiveStrips.map((strip) => (
            <article key={strip.id} className={`jshs-feature-strip is-${strip.theme}`} role="listitem">
              <div className="jshs-feature-strip-visual" aria-hidden="true">
                {strip.visual === "gauge" && (
                  <div className="jshs-visual-gauge">
                    <svg viewBox="0 0 100 100" className="jshs-gauge-svg">
                      <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(5,150,105,0.15)" strokeWidth="8" />
                      <circle cx="50" cy="50" r="40" fill="none" stroke="#059669" strokeWidth="8" strokeDasharray="251.2" strokeDashoffset="65" strokeLinecap="round" />
                    </svg>
                    <span className="jshs-gauge-val">A++</span>
                  </div>
                )}
                {strip.visual === "rank-cards" && (
                  <div className="jshs-visual-rank-cards">
                    <div className="jshs-visual-card is-rank1">
                      <span className="jshs-crown">👑</span>
                      <span>第 1 志願</span>
                    </div>
                    <div className="jshs-visual-card is-rank2">第 2 志願</div>
                  </div>
                )}
                {strip.visual === "calendar" && (
                  <div className="jshs-visual-calendar">
                    <div className="jshs-cal-head" />
                    <div className="jshs-cal-body">
                      <span className="jshs-cal-day">會考</span>
                      <span className="jshs-cal-check">✓</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="jshs-feature-strip-content">
                <div className="jshs-feature-strip-header">
                  <SiteIcon name={strip.icon} size={20} className="jshs-feature-strip-icon" aria-hidden="true" />
                </div>

                <h3 className="jshs-feature-strip-title">{strip.label}</h3>
                <p className="jshs-feature-strip-desc">{strip.description}</p>

                <div className="jshs-feature-strip-highlights flex flex-wrap gap-2" role="list" aria-label="快速進入點">
                  {strip.highlights.map((hl, idx) => (
                    <Link key={hl.label} href={hl.href} className="jshs-feature-strip-pill" role="listitem">
                      {hl.label}
                    </Link>
                  ))}
                </div>

                <div className="jshs-feature-strip-ctas">
                  <Link href={strip.cta.href} className="jshs-feature-strip-cta-primary">
                    {strip.cta.label} <SiteIcon name="chevron-right" size={16} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}