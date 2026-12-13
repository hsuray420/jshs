"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { SiteIcon, type SiteIconName } from "@/components/site-icons";
import type { MenuGroup, MenuItem, PrimaryNavigationItem } from "@/lib/site-map";
import { featureThemeFor, type FeatureTheme } from "@/components/navigation/feature-theme";

export type NavigationItem = PrimaryNavigationItem & { icon?: SiteIconName; tone?: string };
type MenuSection = Readonly<{ label?: string; items: readonly MenuItem[] }>;

const fallbackIcons: Readonly<Record<string, SiteIconName>> = {
  "全國校科查詢": "search", "學校地圖": "school", "學校比較": "compare", "通勤比較": "route",
  "歷年錄取": "history", "費用試算": "calculator", "學長姐分享": "messages", "校園開放日": "calendar", "群科介紹": "book",
  "模擬考中心": "calculator", "我的模考": "chart", "成績趨勢": "chart", "模考落點": "target", "對答案": "check",
  "成績積分試算": "calculator", "積分規則": "book", "個人積分摘要": "chart",
  "自己排": "planner", "志願探索": "search", "版本紀錄": "history", "列印／下載": "file", "官方選填平台": "school",
  "模擬志願選填": "planner", "探索志願": "search", "興趣測驗": "target", "模擬考分數試算": "calculator",
  "升學總覽": "calendar", "重要時程": "calendar", "現在該做什麼": "check", "我的待辦": "check",
  "升學入門": "book", "志願與積分": "calculator", "特殊入學與資格": "shield", "升學百科": "knowledge", "生涯探索": "target", "升學動態": "bell", "官方公告": "knowledge", "官方簡章與規則": "file", "官方招生時程": "calendar", "官方招生平台": "school",
  "資料來源": "shield", "資料更新狀態": "history", "15 區建置進度": "chart", "試算與分析方法": "calculator", "資料版本紀錄": "history", "錯誤回報": "messages", "平台可信度說明": "shield", "資料更新紀錄": "history",
  "官方資料來源與方法": "shield", "15 區建置與更新狀態": "chart", "分享錄取成績／學長姐經驗": "pencil",
  "關於本站": "knowledge", "贊助與編輯獨立": "shield", "支持／合作": "messages", "聯絡我們": "messages", "服務狀態": "check", "隱私權政策": "shield", "服務條款": "file", "Cookie／資料使用說明": "file",
};

function itemIcon(item: MenuItem): SiteIconName { return (item.icon as SiteIconName | undefined) || fallbackIcons[item.label] || "more"; }

export function groupMenuSections(group: MenuGroup): readonly MenuSection[] {
  const sections: MenuSection[] = [];
  const sectionIndexes = new Map<string, number>();
  for (const item of group.items) {
    if (item.children?.length) {
      sections.push({ label: item.label, items: item.children });
      continue;
    }
    const label = item.section || undefined;
    const key = label || "";
    const existingIndex = sectionIndexes.get(key);
    if (existingIndex !== undefined) {
      const existing = sections[existingIndex];
      sections[existingIndex] = { ...existing, items: [...existing.items, item] };
    } else {
      sectionIndexes.set(key, sections.length);
      sections.push({ label, items: [item] });
    }
  }
  return sections;
}

export function NavMegaMenuItem({ item, onNavigate, mobile = false, theme }: { item: MenuItem; onNavigate?: () => void; mobile?: boolean; theme: FeatureTheme }) {
  return <Link href={item.href} onClick={onNavigate} role="menuitem" className={`jshs-nav-mega-item jshs-nav-theme--${theme}${mobile ? " is-mobile" : ""}`}>
    <span className="jshs-nav-mega-icon" aria-hidden="true"><SiteIcon name={itemIcon(item)} size={20} /></span>
    <span className="jshs-nav-mega-item-copy"><b>{item.label}</b></span>
    <SiteIcon name="chevron-right" size={16} className="jshs-nav-mega-chevron" />
  </Link>;
}

export function NavDropdownHeader({ group }: { group: MenuGroup }) {
  return <header className="jshs-nav-mega-header">
    <h2>{group.eyebrow}</h2>
  </header>;
}

export function NavDropdownSection({ section, onNavigate, mobile = false, theme }: { section: MenuSection; onNavigate?: () => void; mobile?: boolean; theme: FeatureTheme }) {
  return <section className="jshs-nav-mega-section">
    {section.label ? <h3>{section.label}</h3> : null}
    <div className="jshs-nav-mega-section-items">{section.items.map((item) => <NavMegaMenuItem key={item.label} item={item} onNavigate={onNavigate} mobile={mobile} theme={theme} />)}</div>
  </section>;
}

export function NavTrustDropdownGrid({ onNavigate, mobile = false }: { onNavigate?: () => void; mobile?: boolean }) {
  const theme = featureThemeFor("資料與信任");
  return (
    <div className={`jshs-nav-trust-wrap ${mobile ? "is-mobile" : ""}`}>
      {/* 上層：主視覺區（左右兩欄，共 4 個大圖標按鈕） */}
      <div className={`grid gap-4 ${mobile ? "grid-cols-1" : "grid-cols-2"}`}>
        {/* 左欄：來源與進度 */}
        <div className="flex flex-col gap-1.5">
          <h3 className="px-1 text-xs font-bold uppercase tracking-wider text-slate-500">來源與進度</h3>
          <div className="flex flex-col gap-1">
            <Link
              href="/trust/sources"
              onClick={onNavigate}
              role="menuitem"
              className={`jshs-nav-mega-item jshs-nav-theme--${theme}${mobile ? " is-mobile" : ""}`}
            >
              <span className="jshs-nav-mega-icon" aria-hidden="true"><SiteIcon name="shield" size={20} /></span>
              <span className="jshs-nav-mega-item-copy"><b>官方資料來源與方法</b></span>
              <SiteIcon name="chevron-right" size={16} className="jshs-nav-mega-chevron" />
            </Link>
            <Link
              href="/trust/status"
              onClick={onNavigate}
              role="menuitem"
              className={`jshs-nav-mega-item jshs-nav-theme--${theme}${mobile ? " is-mobile" : ""}`}
            >
              <span className="jshs-nav-mega-icon" aria-hidden="true"><SiteIcon name="chart" size={20} /></span>
              <span className="jshs-nav-mega-item-copy"><b>15 區建置與更新狀態</b></span>
              <SiteIcon name="chevron-right" size={16} className="jshs-nav-mega-chevron" />
            </Link>
          </div>
        </div>

        {/* 右欄：社群分享與回報 */}
        <div className="flex flex-col gap-1.5">
          <h3 className="px-1 text-xs font-bold uppercase tracking-wider text-slate-500">社群分享與回報</h3>
          <div className="flex flex-col gap-1">
            <Link
              href="/schools/alumni?action=submit"
              onClick={onNavigate}
              role="menuitem"
              className={`jshs-nav-mega-item jshs-nav-theme--${theme}${mobile ? " is-mobile" : ""}`}
            >
              <span className="jshs-nav-mega-icon" aria-hidden="true"><SiteIcon name="pencil" size={20} /></span>
              <span className="jshs-nav-mega-item-copy"><b>分享錄取成績／學長姐經驗</b></span>
              <SiteIcon name="chevron-right" size={16} className="jshs-nav-mega-chevron" />
            </Link>
            <Link
              href="/trust/report"
              onClick={onNavigate}
              role="menuitem"
              className={`jshs-nav-mega-item jshs-nav-theme--${theme}${mobile ? " is-mobile" : ""}`}
            >
              <span className="jshs-nav-mega-icon" aria-hidden="true"><SiteIcon name="messages" size={20} /></span>
              <span className="jshs-nav-mega-item-copy"><b>錯誤回報</b></span>
              <SiteIcon name="chevron-right" size={16} className="jshs-nav-mega-chevron" />
            </Link>
          </div>
        </div>
      </div>

      {/* 下層：面板底部輕量連結列 Bottom Footer Bar */}
      <div className="border-t border-slate-100 pt-3 mt-3 flex flex-wrap items-center justify-between gap-y-2 text-xs text-slate-500">
        <div className="flex flex-wrap items-center gap-1.5">
          <Link href="/trust/about" role="menuitem" onClick={onNavigate} className="hover:text-[#0071e3] transition-colors">
            關於本站
          </Link>
          <span className="text-slate-300">·</span>
          <Link href="/trust/sponsor" role="menuitem" onClick={onNavigate} className="hover:text-[#0071e3] transition-colors">
            贊助與編輯獨立
          </Link>
          <span className="text-slate-300">·</span>
          <Link href="/support" role="menuitem" onClick={onNavigate} className="hover:text-[#0071e3] transition-colors">
            支持／合作
          </Link>
        </div>
        <span className="hidden sm:inline text-slate-300">｜</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <Link href="/trust/privacy" role="menuitem" onClick={onNavigate} className="hover:text-[#0071e3] transition-colors">
            隱私權政策
          </Link>
          <span className="text-slate-300">·</span>
          <Link href="/trust/terms" role="menuitem" onClick={onNavigate} className="hover:text-[#0071e3] transition-colors">
            服務條款
          </Link>
          <span className="text-slate-300">·</span>
          <Link href="/trust/credibility" role="menuitem" onClick={onNavigate} className="hover:text-[#0071e3] transition-colors">
            Cookie／資料使用說明
          </Link>
        </div>
      </div>
    </div>
  );
}

export function NavDropdownGrid({ group, onNavigate, mobile = false }: { group: MenuGroup; onNavigate?: () => void; mobile?: boolean }) {
  if (group.label === "資料與信任") {
    return <NavTrustDropdownGrid onNavigate={onNavigate} mobile={mobile} />;
  }
  const theme = featureThemeFor(group.label);
  return <div className={`jshs-nav-mega-grid jshs-nav-theme--${theme}${mobile ? " is-mobile" : ""}`}>{groupMenuSections(group).map((section, index) => <NavDropdownSection key={`${section.label || "items"}-${index}`} section={section} onNavigate={onNavigate} mobile={mobile} theme={theme} />)}</div>;
}

export function NavDropdownFooter({ group, onNavigate }: { group: MenuGroup; onNavigate?: () => void }) {
  const href = group.label === "找學校" ? "/schools" : group.href;
  return <footer className="jshs-nav-mega-footer"><Link href={href} role="menuitem" onClick={onNavigate}>查看全部{group.label}<SiteIcon name="chevron-right" size={16} /></Link></footer>;
}

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function NavDropdown({
  item,
  group,
  active,
  open,
  onToggle,
  onHover,
  onLeave,
  onPanelEnter,
  onNavigate,
}: {
  item: NavigationItem;
  group: MenuGroup;
  active: boolean;
  open: boolean;
  onToggle: () => void;
  onHover?: () => void;
  onLeave?: () => void;
  onPanelEnter?: () => void;
  onNavigate: () => void;
}) {
  const [panelStyle, setPanelStyle] = useState<CSSProperties>({});
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = `jshs-nav-mega-${item.label}`;

  const calculatePosition = useCallback((): CSSProperties | null => {
    const details = rootRef.current;
    if (!details || typeof window === "undefined") return null;
    const trigger = details.getBoundingClientRect();
    const panel = panelRef.current;
    const width = panel ? panel.getBoundingClientRect().width : Math.min(window.innerWidth - 48, 680);
    const padding = 24;
    const left = Math.max(padding, Math.min(window.innerWidth - width - padding, trigger.left + trigger.width / 2 - width / 2));
    return { left: `${Math.round(left - trigger.left)}px`, right: "auto" };
  }, []);

  const handleMouseEnter = () => {
    const pos = calculatePosition();
    if (pos) setPanelStyle(pos);
    onHover?.();
  };

  const handleToggle = () => {
    if (!open) {
      const pos = calculatePosition();
      if (pos) setPanelStyle(pos);
    }
    onToggle();
  };

  useIsomorphicLayoutEffect(() => {
    if (open) {
      const pos = calculatePosition();
      if (pos) setPanelStyle(pos);
    }
  }, [open, calculatePosition]);

  useEffect(() => {
    if (!open) return undefined;
    const handleResize = () => {
      const pos = calculatePosition();
      if (pos) setPanelStyle(pos);
    };
    window.addEventListener("resize", handleResize, { passive: true });
    return () => window.removeEventListener("resize", handleResize);
  }, [open, calculatePosition]);

  const stateClasses = [open ? "is-open" : "", active ? "is-current" : ""].filter(Boolean).join(" ");
  return <div
    ref={rootRef}
    className={`jshs-desktop-more jshs-nav-dropdown jshs-nav-theme--${featureThemeFor(item.label)} ${stateClasses}`}
    onMouseEnter={handleMouseEnter}
    onMouseLeave={onLeave}
  >
    <button
      type="button"
      aria-label={`${item.label}，展開副選單`}
      aria-haspopup="menu"
      aria-expanded={open}
      aria-controls={panelId}
      onClick={handleToggle}
      onKeyDown={(event) => {
        if (event.key === "ArrowDown") {
          event.preventDefault();
          if (!open) handleToggle();
          window.requestAnimationFrame(() => panelRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus());
        }
      }}
    >
      <span>{item.label}</span>
      <SiteIcon name="chevron-down" size={16} className="jshs-nav-dropdown-chevron" />
    </button>
    {open ? <div
      ref={panelRef}
      id={panelId}
      role="menu"
      style={panelStyle}
      className="jshs-nav-mega-panel"
      onKeyDown={(event) => {
        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
        const items = Array.from(panelRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') || []);
        if (!items.length) return;
        const current = items.indexOf(document.activeElement as HTMLElement);
        const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : event.key === "ArrowDown" ? (current + 1) % items.length : (current <= 0 ? items.length : current) - 1;
        event.preventDefault();
        items[next]?.focus();
      }}
      onMouseEnter={onPanelEnter}
      onMouseLeave={onLeave}
    >
      <NavDropdownHeader group={group} />
      <NavDropdownGrid group={group} onNavigate={onNavigate} />
      <NavDropdownFooter group={group} onNavigate={onNavigate} />
    </div> : null}
  </div>;
}

export function NavMobileAccordion({ item, group, onNavigate }: { item: NavigationItem; group: MenuGroup; onNavigate: () => void }) {
  return <details className={`jshs-mobile-group jshs-nav-mobile-accordion jshs-nav-theme--${featureThemeFor(item.label)}`} open={item.label === "找學校"}>
    <summary className="jshs-mobile-group-heading"><span className="jshs-nav-mobile-icon" aria-hidden="true"><SiteIcon name={item.icon || "more"} size={19} /></span><span><b>{item.label}</b></span><SiteIcon name="chevron-down" size={17} /></summary>
    <div className="jshs-nav-mobile-body"><NavDropdownGrid group={group} onNavigate={onNavigate} mobile /><NavDropdownFooter group={group} onNavigate={onNavigate} /></div>
  </details>;
}
