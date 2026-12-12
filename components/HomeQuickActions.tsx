import Link from "next/link";
import { SiteIcon, type SiteIconName } from "@/components/site-icons";

type QuickActionItem = Readonly<{
  label: string;
  description: string;
  href: string;
  theme: "analytics" | "planner" | "schedule" | "mock-exam";
  icon: SiteIconName;
}>;

const QUICK_ACTIONS: readonly QuickActionItem[] = [
  {
    label: "會考落點與成績分析",
    description: "依 15 就學區規則試算積分",
    href: "/scores/admission",
    theme: "analytics",
    icon: "calculator",
  },
  {
    label: "116 模擬志願選填",
    description: "AI 分析志願合理性與排序",
    href: "/planner/custom",
    theme: "planner",
    icon: "planner",
  },
  {
    label: "重要升學日程倒數",
    description: "階段倒數、待辦與官方時程",
    href: "/schedule/now",
    theme: "schedule",
    icon: "calendar",
  },
  {
    label: "模擬考中心",
    description: "對答案、分數試算與歷年趨勢",
    href: "/scores/mock",
    theme: "mock-exam",
    icon: "chart",
  },
];

export function HomeQuickActions() {
  return (
    <section className="jshs-quick-actions" aria-labelledby="quick-actions-title">
      <h2 id="quick-actions-title" className="sr-only">高頻升學工具</h2>
      <ul className="jshs-quick-actions-grid" role="list">
        {QUICK_ACTIONS.map((action) => (
          <li key={action.href}>
            <Link href={action.href} className={`jshs-quick-card jshs-theme--${action.theme}`}>
              <span className="jshs-quick-icon" aria-hidden="true">
                <SiteIcon name={action.icon} size={22} />
              </span>
              <span className="jshs-quick-copy">
                <strong>{action.label}</strong>
                <small>{action.description}</small>
              </span>
              <SiteIcon name="chevron-right" size={16} className="jshs-quick-chevron" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
