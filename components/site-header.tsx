"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { SiteIcon } from "@/components/site-icons";
import { NavDropdown, NavMegaMenuItem, NavMobileAccordion, type NavigationItem } from "@/components/navigation/mega-menu";
import { getDistrictLabel, readStoredDistrict, subscribeToDistrict } from "@/lib/district-context";
import { menuGroups, primaryNavigation } from "@/lib/site-map";
import { searchSite } from "@/lib/search-index";
import { SITE_NAME } from "@/lib/brand";

const mobileNavigation = primaryNavigation as readonly NavigationItem[];
const navigationGroups = new Map(menuGroups.map((group) => [group.label, group]));
function navigationDestination(item: NavigationItem) {
  return item.label === "找學校" ? "/schools" : item.href;
}
function districtSnapshot() { return getDistrictLabel(readStoredDistrict()); }

function Brand() {
  return (
    <Link href="/" className="jshs-brand" aria-label={`${SITE_NAME}首頁`}>
      <span className="jshs-brand-logo" aria-hidden="true"><SiteIcon name="school" size={20} /></span>
      <span className="jshs-brand-wordmark"><strong>{SITE_NAME}</strong></span>
    </Link>
  );
}

function NavIcon({ item }: { item: NavigationItem }) { return <SiteIcon name={item.icon || "more"} size={18} />; }

export function SiteHeader({ activeHref }: { activeHref?: string }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [memberName, setMemberName] = useState<string | null>(null);
  const [openDesktopMenu, setOpenDesktopMenu] = useState<string | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const desktopNavRef = useRef<HTMLElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);
  const districtLabel = useSyncExternalStore(subscribeToDistrict, districtSnapshot, () => "選擇就學區");
  const results = useMemo(() => searchSite(query, 12), [query]);
  const desktopNavigation = useMemo(() => mobileNavigation, []);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 16);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    document.body.classList.toggle("jshs-nav-open", drawerOpen);
    if (!drawerOpen) return () => document.body.classList.remove("jshs-nav-open");
    const focusTimer = window.setTimeout(() => searchRef.current?.focus(), 0);
    return () => { window.clearTimeout(focusTimer); document.body.classList.remove("jshs-nav-open"); };
  }, [drawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return;
    function closeDrawerOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") closeDrawer();
    }
    document.addEventListener("keydown", closeDrawerOnEscape);
    return () => document.removeEventListener("keydown", closeDrawerOnEscape);
  }, [drawerOpen]);

  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const closeDesktopMenus = useCallback(() => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    setOpenDesktopMenu(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/member/session", { cache: "no-store", headers: { accept: "application/json" } })
      .then(response => response.ok ? response.json() as Promise<{ authenticated?: boolean; displayName?: string }> : null)
      .then(payload => { if (!cancelled && payload?.authenticated) setMemberName(payload.displayName || "LINE 使用者"); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    function closeOnOutsidePointer(event: PointerEvent) {
      if (desktopNavRef.current?.contains(event.target as Node)) return;
      closeDesktopMenus();
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      const openTrigger = desktopNavRef.current?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]');
      if (!openTrigger) return;
      event.preventDefault();
      closeDesktopMenus();
      window.requestAnimationFrame(() => openTrigger.focus());
    }
    function closeForAi() { closeDesktopMenus(); }
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("jshs:ai-open", closeForAi);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("jshs:ai-open", closeForAi);
    };
  }, [closeDesktopMenus]);

  function openDrawer() { lastFocusRef.current = document.activeElement as HTMLElement | null; setDrawerOpen(true); }
  function closeDrawer() { setDrawerOpen(false); setQuery(""); window.setTimeout(() => lastFocusRef.current?.focus(), 0); }

  const openDesktopMenuNow = useCallback((label: string) => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    setOpenDesktopMenu(label);
    document.dispatchEvent(new Event("jshs:nav-open"));
  }, []);

  const handleNavHover = useCallback((label: string) => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    if (openDesktopMenu) {
      if (openDesktopMenu !== label) openDesktopMenuNow(label);
      return;
    }
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = setTimeout(() => openDesktopMenuNow(label), 70);
  }, [openDesktopMenu, openDesktopMenuNow]);

  const handleNavLeave = useCallback(() => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => setOpenDesktopMenu(null), 180);
  }, []);

  const handlePanelEnter = useCallback(() => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
  }, []);

  const keepSingleDesktopMenu = useCallback((label: string) => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    const willOpen = openDesktopMenu !== label;
    setOpenDesktopMenu(willOpen ? label : null);
    if (!willOpen) return;
    document.dispatchEvent(new Event("jshs:nav-open"));
  }, [openDesktopMenu]);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  return <>
    <header className={`sticky top-0 z-[var(--z-header)] w-full jshs-site-header ${isScrolled ? "is-scrolled" : ""}`}>
      <div className="jshs-header-inner">
        <Brand />
        <nav
          ref={desktopNavRef}
          aria-label="主要導覽"
          className="jshs-desktop-nav"
          onMouseLeave={handleNavLeave}
        >
          {desktopNavigation.map((item) => {
            const group = navigationGroups.get(item.label);
            const active = activeHref === item.activeHref;
            return group ? (
              <NavDropdown
                key={item.label}
                item={item}
                group={group}
                active={active}
                open={openDesktopMenu === item.label}
                onToggle={() => keepSingleDesktopMenu(item.label)}
                onHover={() => handleNavHover(item.label)}
                onLeave={handleNavLeave}
                onPanelEnter={handlePanelEnter}
                onNavigate={closeDesktopMenus}
              />
            ) : null;
          })}
        </nav>
        <div className="jshs-header-utilities">
          <Link href="/search" aria-label="搜尋網站" className="jshs-home-header-search"><SiteIcon name="search" size={18} /></Link>
          <Link href="/account" aria-label="帳號" className="jshs-login-link"><SiteIcon name="account" size={17} /><span>{memberName || "登入"}</span></Link>
          <button type="button" onClick={openDrawer} aria-label="開啟全站導覽" aria-expanded={drawerOpen} className="jshs-header-action jshs-header-menu-button grid place-items-center xl:hidden"><SiteIcon name="menu" size={22} /></button>
        </div>
      </div>
    </header>

    {openDesktopMenu ? (
      <div className="jshs-nav-desktop-backdrop" onClick={closeDesktopMenus} onMouseEnter={handleNavLeave} aria-hidden="true" />
    ) : null}

    {drawerOpen ? (
      <div className="jshs-mobile-drawer-backdrop" onClick={closeDrawer} role="dialog" aria-modal="true" aria-label="全站導覽">
        <div className="jshs-mobile-drawer" onClick={(event) => event.stopPropagation()}>
          <div className="jshs-drawer-grabber" aria-hidden="true" />
          <div className="jshs-mobile-drawer-head">
            <Brand />
            <button type="button" onClick={closeDrawer} aria-label="關閉全站導覽" className="jshs-close-action grid h-10 w-10 place-items-center"><SiteIcon name="close" size={20} /></button>
          </div>
          <div className="jshs-mobile-drawer-body">
            <Link href="/districts" onClick={closeDrawer} className="jshs-mobile-district-card">
              <span><small className="block text-xs text-[var(--text-secondary)]">就學區</small><b className="mt-1 block">{districtLabel}</b></span>
              <span className="flex items-center gap-1 text-sm font-bold">切換<SiteIcon name="chevron-right" size={16} /></span>
            </Link>
            <form action="/search" method="get" className="mt-5">
              <label className="jshs-mobile-search flex items-center gap-2 rounded-xl bg-[var(--bg-subtle)] px-4">
                <SiteIcon name="search" size={18} />
                <span className="sr-only">搜尋內容與功能</span>
                <input ref={searchRef} name="q" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜尋學校、會考、志願、資格…" className="w-full border-0 bg-transparent shadow-none" />
              </label>
            </form>
            {query.trim() ? (
              <div className="mt-5 grid gap-3">
                {results.map((item) => (
                  <NavMegaMenuItem key={item.id} item={{ label: item.title, href: item.href, description: `${item.category} · ${item.body}` }} onNavigate={closeDrawer} mobile theme="trust" />
                ))}
                <Link href={`/search?q=${encodeURIComponent(query.trim())}`} onClick={closeDrawer} className="p-4 text-sm font-bold text-[var(--brand-primary)] jshs-card">查看完整搜尋結果 →</Link>
                {!results.length ? <p className="p-4 text-sm text-[var(--text-tertiary)]">找不到相符內容，試試「中投志願序」、「超額比序」、「資訊科」或「官方簡章」。</p> : null}
              </div>
            ) : (
              <section aria-labelledby="mobile-groups-title" className="mt-7">
                <div><p className="jshs-eyebrow">完整功能</p><h2 id="mobile-groups-title" className="mt-1 text-xl font-bold tracking-tight">依需求找工具</h2></div>
                <div className="mt-5 grid gap-5">
                  {mobileNavigation.map((item) => {
                    const group = navigationGroups.get(item.label);
                    return group ? <NavMobileAccordion key={item.label} item={item} group={group} onNavigate={closeDrawer} /> : null;
                  })}
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    ) : null}

    <nav aria-label={`手機快速導覽：${mobileNavigation.map((item) => item.label).join("、")}`} className="mobile-bottom-nav fixed inset-x-0 bottom-0 z-[var(--z-mobile-nav)] grid grid-cols-5 px-1 pb-[max(8px,var(--safe-bottom))] pt-1.5 xl:hidden">
      {mobileNavigation.slice(0, 5).map((item) => (
        <Link key={item.label} href={navigationDestination(item)} aria-current={activeHref === item.activeHref ? "page" : undefined} className={`jshs-mobile-nav-item is-${item.tone || "trust"} ${activeHref === item.activeHref ? "is-active" : ""}`}>
          <NavIcon item={item} />
          <span>{item.label}</span>
        </Link>
      ))}
      <button type="button" onClick={openDrawer} aria-label="開啟更多功能選單" aria-expanded={drawerOpen} className={`jshs-mobile-nav-item ${drawerOpen ? "is-active" : ""}`}>
        <SiteIcon name="menu" size={24} />
        <span>更多</span>
      </button>
    </nav>
  </>;
}
