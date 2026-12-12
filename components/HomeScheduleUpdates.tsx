"use client";

import Link from "next/link";
import { SiteIcon } from "@/components/site-icons";

const scheduleItems = [
  {
    label: "116 會考倒數",
    date: "2025-05-17",
    description: "國中教育會考（五科）",
    href: "/schedule/timeline",
    urgent: true,
  },
  {
    label: "免試入學網路報名",
    date: "2025-05-19",
    description: "至 5/25 23:59 截止",
    href: "/schedule/timeline",
    urgent: false,
  },
  {
    label: "特招甄選簡章公布",
    date: "2025-03-01",
    description: "各校特色招生簡章陸續釋出",
    href: "/eligibility",
    urgent: false,
  },
  {
    label: "模擬志願選填開放",
    date: "2025-05-20",
    description: "模擬填報系統開放試填",
    href: "/planner/custom",
    urgent: false,
  },
  {
    label: "正式志願選填",
    date: "2025-06-23",
    description: "至 6/29 23:59 截止",
    href: "/planner/custom",
    urgent: false,
  },
  {
    label: "免試入學放榜",
    date: "2025-07-08",
    description: "錄取結果查詢",
    href: "/schedule/timeline",
    urgent: false,
  },
] as const;

const announcements = [
  {
    title: "116 學年度免試入學比序規則已更新",
    date: "2025-01-15",
    href: "/scores/rules",
    badge: "重要",
  },
  {
    title: "五專優免簡章彙整表發布",
    date: "2025-02-10",
    href: "/knowledge",
    badge: "新增",
  },
  {
    title: "各就學區模擬選填說明會場次公告",
    date: "2025-03-01",
    href: "/schedule/timeline",
    badge: "活動",
  },
] as const;

function DaysUntil(targetDate: string): number {
  const today = new Date();
  const target = new Date(targetDate + "T00:00:00");
  const diff = target.getTime() - today.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function HomeScheduleUpdates() {
  const withDays = scheduleItems.map((item) => ({
    ...item,
    daysLeft: DaysUntil(item.date),
  }));

  return (
    <section className="jshs-home-schedule" aria-labelledby="schedule-title">
      <div className="jshs-v2-container">
        <div className="jshs-home-section-heading">
          <div>
            <p className="jshs-home-section-label"><span aria-hidden="true" />時程與最新消息</p>
            <h2 id="schedule-title">掌握 116 升學關鍵節點</h2>
            <p>重要日程倒數與官方最新公告，不錯過任何關鍵時間點。</p>
          </div>
          <Link href="/schedule/timeline" className="jshs-heading-more">
            完整時程表 <SiteIcon name="chevron-right" size={16} />
          </Link>
        </div>

        <div className="jshs-schedule-grid" role="list">
          {/* Countdown Cards */}
          <div className="jshs-schedule-countdowns" role="list">
            {withDays.map((item) => (
              <article
                key={item.label}
                className={`jshs-countdown-card ${item.urgent ? "is-urgent" : "is-neutral"}`}
                role="listitem"
              >
                <div className="jshs-countdown-header">
                  <span className="jshs-countdown-badge">{item.urgent ? "進行中" : "即將到來"}</span>
                  <Link href={item.href} className="jshs-countdown-link" aria-label={`查看 ${item.label} 詳細資訊`}>
                    <SiteIcon name="chevron-right" size={14} />
                  </Link>
                </div>
                <h3 className="jshs-countdown-title">{item.label}</h3>
                <p className="jshs-countdown-desc">{item.description}</p>
                <div className="jshs-countdown-timer">
                  <span className="jshs-countdown-days">{item.daysLeft > 0 ? item.daysLeft : 0}</span>
                  <span className="jshs-countdown-unit">天</span>
                  <time className="jshs-countdown-date" dateTime={item.date}>
                    {new Date(item.date).toLocaleDateString("zh-TW", { month: "long", day: "numeric" })}
                  </time>
                </div>
                {item.urgent && <span className="jshs-countdown-urgent" aria-live="polite">建議立即行動</span>}
              </article>
            ))}
          </div>

          {/* Announcements */}
          <aside className="jshs-schedule-announcements" role="complementary" aria-labelledby="announcements-title">
            <h3 id="announcements-title" className="jshs-announcements-title">
              <SiteIcon name="bell" size={18} />
              最新公告
            </h3>
            <ul className="jshs-announcements-list" role="list">
              {announcements.map((item) => (
                <li key={item.title} className="jshs-announcement-item">
                  <Link href={item.href} className="jshs-announcement-link">
                    <span className="jshs-announcement-badge">{item.badge}</span>
                    <span className="jshs-announcement-text">{item.title}</span>
                    <time className="jshs-announcement-date" dateTime={item.date}>
                      {new Date(item.date).toLocaleDateString("zh-TW", { year: "numeric", month: "2-digit", day: "2-digit" })}
                    </time>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/schedule/timeline" className="jshs-announcements-more">
              查看全部公告 <SiteIcon name="chevron-right" size={14} />
            </Link>
          </aside>
        </div>

        {/* Quick Action: What should I do now */}
        <div className="jshs-schedule-now-action">
          <Link href="/schedule/now" className="jshs-now-action-link">
            <SiteIcon name="target" size={22} />
            <div>
              <strong>現在該做什麼？</strong>
              <span>輸入年級與就學區，取得專屬行動清單</span>
            </div>
            <SiteIcon name="chevron-right" size={20} />
          </Link>
        </div>
      </div>
    </section>
  );
}