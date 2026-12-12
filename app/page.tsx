import type { Metadata } from "next";
import Link from "next/link";
import { SchoolMedia } from "@/components/school-media";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SiteIcon } from "@/components/site-icons";
import { getSchoolCardName } from "@/lib/school-card-name";
import { HomeUnifiedSearch } from "@/components/HomeUnifiedSearch";
import { HomeQuickActions } from "@/components/HomeQuickActions";
import { HomeTrustBar } from "@/components/HomeTrustBar";
import { HomePopularSchoolsByDistrict } from "@/components/HomePopularSchoolsByDistrict";
import { HomeFeatureDeepDive } from "@/components/HomeFeatureDeepDive";
import { HomeScheduleUpdates } from "@/components/HomeScheduleUpdates";
import { getSchoolSearchIndex } from "@/lib/school-search-index";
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

const featuredCodes = ["353301", "353303", "330301", "194303"];

export default function HomePage() {
  const schools = getSchoolSearchIndex();
  const featured = featuredCodes.map((code) => schools.find((school) => school.code === code)).filter(Boolean);

  return (
    <main className="jshs-v2-home min-h-screen">
      <SiteHeader activeHref="/" />

      {/* Hero Stage with Apple Morning Dawn Lighting */}
      <section className="jshs-v2-hero" aria-labelledby="home-hero-title">
        <div className="jshs-v2-container jshs-v2-hero-content">
          <div className="jshs-v2-hero-copy">
            <div className="jshs-home-badge">
              <span className="jshs-badge-dot" aria-hidden="true" />
              <p className="jshs-home-eyebrow">116 學年度升學資訊 · 官方資料整理</p>
            </div>

            <h1 id="home-hero-title">
              找到屬於你的下一站。
            </h1>

            <p className="jshs-home-lead">
              探索高中、高職與五專，<br />
              從認識學校開始，找到適合自己的方向。
            </p>

            <HomeUnifiedSearch />

            <HomeQuickActions />

            <div className="jshs-hero-actions">
              <Link href="/schools" className="jshs-v2-all-schools">
                瀏覽所有學校 <span aria-hidden="true">→</span>
              </Link>
              <span className="jshs-hero-divider" aria-hidden="true">·</span>
              <Link href="/districts" className="jshs-hero-district-link">
                查看 15 就學區總覽
              </Link>
            </div>
          </div>
        </div>
        <div className="jshs-v2-hero-image" aria-hidden="true" />
      </section>

      {/* P2: Trust & Authority Bar - 5 trust indicators */}
      <HomeTrustBar />

      {/* P2: Feature Deep-dive Strips - 3 alternating strips */}
      <HomeFeatureDeepDive />

      {/* P2: Popular Schools by District Filter - replaces static popular schools */}
      <HomePopularSchoolsByDistrict />

      {/* Spotlight Dark Card: Brand Commitment & Trust Arena */}
      <section className="jshs-v2-container jshs-home-belief is-truthful">
        <div className="jshs-belief-glow" aria-hidden="true" />
        <div className="jshs-belief-body">
          <p className="jshs-home-eyebrow">MORE THAN SCHOOLS · 資料真實性承諾</p>
          <h2>
            不只是升學，<br />
            而是更多可能
          </h2>
          <p>
            {SITE_NAME}將官方升學資料整理成可查詢、可理解、可規劃的下一步。資料未提供的地方會清楚標示，不用漂亮數字填補。
          </p>
          <div className="jshs-belief-actions">
            <Link href="/schools" className="jshs-home-dark-button">
              開始探索 <SiteIcon name="chevron-right" size={16} />
            </Link>
            <Link href="/trust" className="jshs-home-ghost-button">
              查看資料與信任說明 →
            </Link>
          </div>
        </div>
      </section>

      {/* P3: Schedule & Updates Section */}
      <HomeScheduleUpdates />

      <SiteFooter />
    </main>
  );
}
