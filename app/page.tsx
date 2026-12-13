import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { HomeUnifiedSearch } from "@/components/HomeUnifiedSearch";
import { HomeQuickActions } from "@/components/HomeQuickActions";
import { HomeTrustBar } from "@/components/HomeTrustBar";
import { HomePopularSchoolsByDistrict } from "@/components/HomePopularSchoolsByDistrict";
import { HomeFeatureDeepDive } from "@/components/HomeFeatureDeepDive";
import { HomeScheduleUpdates } from "@/components/HomeScheduleUpdates";
import { SITE_NAME } from "@/lib/brand";

const homeTitle = `${SITE_NAME} — 全國國中升學資訊與免試志願試算平台`;
const homeDescription = "找學校、模擬考落點、會考免試積分試算、志願排序與升學時程指南，全台 15 就學區官方資料整理。";
export const metadata: Metadata = {
  title: homeTitle,
  description: homeDescription,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "zh_TW",
    url: "/",
    siteName: SITE_NAME,
    title: homeTitle,
    description: homeDescription,
  },
  twitter: {
    card: "summary",
    title: homeTitle,
    description: homeDescription,
  },
};

export default function HomePage() {
  return (
    <main className="min-h-screen jshs-page-shell">
      <SiteHeader activeHref="/" />

      {/* P1: Hero Section */}
      <section className="jshs-hero-section" aria-labelledby="home-hero-title">
        <div className="jshs-container jshs-hero-content">
          <div className="jshs-hero-copy">
            <div className="jshs-hero-eyebrow">
              <span className="jshs-badge-dot" aria-hidden="true" />
              <span>116 學年度升學資訊 · 官方資料整理</span>
            </div>

            <h1 id="home-hero-title" className="jshs-hero-title">
              找到屬於你的下一站。
            </h1>

            <p className="jshs-hero-lead">
              探索高中、高職與五專，從認識學校開始，找到適合自己的方向。
            </p>

            <div className="jshs-hero-search-wrapper">
              <HomeUnifiedSearch />
            </div>

            <div className="jshs-hero-actions">
              <Link href="/schools" className="jshs-btn jshs-btn-primary jshs-btn-lg">
                瀏覽所有學校 <span aria-hidden="true">→</span>
              </Link>
              <Link href="/scores" className="jshs-btn jshs-btn-quiet">
                會考成績分析
              </Link>
              <Link href="/planner" className="jshs-btn jshs-btn-quiet">
                模擬志願選填
              </Link>
            </div>
          </div>

          <div className="jshs-hero-image-wrap" aria-hidden="true">
            <div className="jshs-hero-image" />
          </div>
        </div>
      </section>

      {/* P2: Quick Actions — 高頻升學工具 */}
      <HomeQuickActions />

      {/* P3: Feature Deep Dive — 三大核心工具 */}
      <HomeFeatureDeepDive />

      {/* P4: Popular Schools by District — 探索學校 */}
      <HomePopularSchoolsByDistrict />

      {/* P5: Schedule & Updates — 升學日程 */}
      <HomeScheduleUpdates />

      {/* P6: Trust & Authority — 資料與信任 */}
      <HomeTrustBar />

      <SiteFooter />
    </main>
  );
}
