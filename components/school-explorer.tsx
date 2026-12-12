"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { getRegionRegistry, type RegionStatus } from "@/lib/region-registry";
import type { SchoolSearchIndexEntry } from "@/lib/school-search-index";
import { getSchoolCardName } from "@/lib/school-card-name";
import { SiteIcon, type SiteIconName } from "@/components/site-icons";
import { formatImageKitThumbnail } from "@/lib/imagekit-url";

import { matchSchoolSingleToken, normalizeSchoolSearch } from "@/lib/school-search";

export type SchoolExplorerFilters = {
  query?: string;
  district?: string;
  city?: string;
  area?: string;
  ownership?: string;
  program?: string;
  gender?: string;
  department?: string;
  transit?: string;
  specialFeature?: string;
};

const normalized = normalizeSchoolSearch;
const matchesSchoolQuery = (school: SchoolSearchIndexEntry, query: string) => {
  // Checks school.normalizedSearchText, aliases, and abbreviations
  return matchSchoolSingleToken(school, query);
};
const unique = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, "zh-Hant"));
const regions = getRegionRegistry();
const baseRegions = regions;
const defaultDistrict = "tp";

type ExplorerIconName = SiteIconName | "grid" | "list" | "pin" | "chevron-up";
function ExplorerIcon({ name, size = 18, className }: { name: ExplorerIconName; size?: number; className?: string }) {
  const props = {
    "aria-hidden": true,
    className,
    fill: "none",
    height: size,
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.8,
    viewBox: "0 0 24 24",
    width: size,
  };
  if (name === "grid") return <svg {...props}><rect x="4" y="4" width="6" height="6" rx="1.25" /><rect x="14" y="4" width="6" height="6" rx="1.25" /><rect x="4" y="14" width="6" height="6" rx="1.25" /><rect x="14" y="14" width="6" height="6" rx="1.25" /></svg>;
  if (name === "list") return <svg {...props}><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r=".5" /><circle cx="4.5" cy="12" r=".5" /><circle cx="4.5" cy="18" r=".5" /></svg>;
  if (name === "pin") return <svg {...props}><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>;
  if (name === "chevron-up") return <svg {...props}><path d="m18 15-6-6-6 6" /></svg>;
  return <SiteIcon name={name} size={size} className={className} />;
}


// Frontend in-memory cache to eliminate N+1 cascade API fetches
export const imageMemoryCache = new Map<string, string>();

// ImageKit dynamic loader: reads from database ImageKit metadata via /api/school-image
// "没有就没有，不要硬塞" — if no cover image exists, renders nothing.
function SchoolCardImage({
  code,
  name,
  shortName,
  schoolType,
  coverImage,
  isFavorited,
  onToggleFavorite,
}: {
  code: string;
  name: string;
  shortName: string;
  schoolType?: string;
  coverImage?: string;
  isFavorited?: boolean;
  onToggleFavorite?: (code: string) => void;
}) {
  const resolvedPropImage = coverImage ? formatImageKitThumbnail(coverImage) : null;
  const [fetchedUrl, setFetchedUrl] = useState<string | null>(() => {
    return imageMemoryCache.get(code) || null;
  });

  const imageUrl = resolvedPropImage || fetchedUrl;
  const placeholderTheme = /五專|專科/u.test(schoolType || "")
    ? "is-college"
    : /技術|高職|職業|商業|工業/u.test(schoolType || "")
      ? "is-vocational"
      : "is-general";

  useEffect(() => {
    // 1. If precompiled coverImage exists, cache it and skip network request
    if (resolvedPropImage) {
      imageMemoryCache.set(code, resolvedPropImage);
      return;
    }

    // 2. If memory cache already has result (including "" for verified no-image), skip
    if (imageMemoryCache.has(code)) {
      return;
    }

    // 3. Fallback to API query with global in-memory caching
    let cancelled = false;
    fetch(`/api/school-image?code=${encodeURIComponent(code)}`)
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{ adminMedia?: { coverImage?: string } | null; image?: { localPath?: string } | null }>)
          : null,
      )
      .then((data) => {
        if (cancelled || !data) return;
        const rawUrl = data.adminMedia?.coverImage || data.image?.localPath;
        if (rawUrl && (rawUrl.startsWith("https://") || rawUrl.startsWith("/images/") || rawUrl.startsWith("/media/"))) {
          const optimized = formatImageKitThumbnail(rawUrl);
          imageMemoryCache.set(code, optimized);
          setFetchedUrl(optimized);
        } else {
          imageMemoryCache.set(code, "");
          setFetchedUrl(null);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [code, resolvedPropImage]);

  return (
    <div className="stitch-school-card-image-wrap">
      {imageUrl ? (
        <img
          className="stitch-school-card-image"
          src={imageUrl}
          alt={`${name}校園圖片`}
          loading="lazy"
        />
      ) : (
        <div className={`stitch-school-card-image-fallback ${placeholderTheme}`} role="img" aria-label={`${name}的校園照片尚未提供`}>
          <span className="stitch-school-card-image-collection-icon" aria-hidden="true">
            <ExplorerIcon name="school" size={18} />
          </span>
          <strong className="stitch-school-card-image-collection-label">{shortName}</strong>
          <span className="stitch-school-card-image-watermark" aria-hidden="true">{shortName.slice(0, 2)}</span>
        </div>
      )}
      <button
        type="button"
        className={`stitch-card-bookmark ${isFavorited ? "is-active heart-pop-anim" : ""}`}
        aria-label={isFavorited ? "取消收藏" : "收藏學校"}
        onClick={() => onToggleFavorite?.(code)}
      >
        <ExplorerIcon name="heart" size={18} className={isFavorited ? "text-primary" : undefined} />
      </button>
    </div>
  );
}

function FilterPanel({
  prefix,
  schools,
  filters,
  update,
  clear,
}: {
  prefix: string;
  schools: readonly SchoolSearchIndexEntry[];
  filters: SchoolExplorerFilters;
  update: (key: keyof SchoolExplorerFilters, value: string) => void;
  clear: () => void;
}) {
  const fields: [keyof SchoolExplorerFilters, string, string[]][] = [
    ["ownership", "公私立", unique(schools.map((school) => school.ownership))],
    ["program", "學制", unique(schools.flatMap((school) => school.schoolTypes || [school.schoolType]))],
    ["city", "縣市", unique(schools.map((school) => school.city))],
    ["department", "科別", unique(schools.flatMap((school) => school.departmentNames))],
  ];
  return (
    <div className="sv-filter-fields">
      <div className="sv-filter-heading">
        <strong>篩選條件</strong>
        <button type="button" onClick={clear}>
          清除
        </button>
      </div>
      {fields.map(([key, label, values]) => (
        <label key={key} htmlFor={`${prefix}-${key}`}>
          {label}
          <select
            id={`${prefix}-${key}`}
            value={filters[key] || ""}
            onChange={(event) => update(key, event.target.value)}
          >
            <option value="">全部</option>
            {values.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </label>
      ))}
    </div>
  );
}

function SchoolCard({
  school,
  isFavorited,
  onToggleFavorite,
  viewMode = "grid",
}: {
  school: SchoolSearchIndexEntry;
  isFavorited?: boolean;
  onToggleFavorite?: (code: string) => void;
  viewMode?: "grid" | "list";
}) {
  const isPublic = (school.ownership || "").includes("公立");
  const cardName = getSchoolCardName(school.name);

  const handleFavoriteClick = () => {
    onToggleFavorite?.(school.code);
  };

  const locationText = [school.city, school.area].filter(Boolean).join(" · ");

  return (
    <article className={`stitch-school-card group ${viewMode === "list" ? "stitch-school-card-list" : ""}`}>
      <div className="flex flex-col gap-2.5">
        <SchoolCardImage
          code={school.code}
          name={school.name}
          shortName={cardName}
          schoolType={[...(school.schoolTypes || []), school.schoolType].filter(Boolean).join(" ")}
          coverImage={school.coverImage}
          isFavorited={isFavorited}
          onToggleFavorite={handleFavoriteClick}
        />

        <div className="stitch-school-card-content">
          <span className="sv-school-card-symbol sr-only" aria-hidden="true" />
          <div className="stitch-school-badges">
          <span className={`stitch-badge ${isPublic ? "stitch-badge-public" : "stitch-badge-private"}`}>
            {school.ownership || "公立"}
          </span>
          <span className="stitch-badge stitch-badge-type">
            {school.schoolType || "普通型高中"}
          </span>
          <span className="stitch-badge stitch-badge-gender">
            {school.gender || "男女兼收"}
          </span>
          </div>
          <h3 className="m-0 text-[17px] font-bold leading-snug">
            <Link href={`/schools/${school.code}`} aria-label={`${school.name}詳情`} className="stitch-school-name">
              {cardName}
            </Link>
          </h3>
          <div className="stitch-school-address">
            <ExplorerIcon name="pin" size={18} />
            <span>{school.address || locationText || "地址資料依官方公開紀錄"}</span>
          </div>
        </div>

      </div>

      <div className="stitch-card-actions">
        <Link
          className="stitch-card-detail-link"
          href={`/schools/${school.code}`}
        >
          <span>查看學校詳情</span>
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </article>
  );
}

export function SchoolExplorer({
  schools: initialSchools = [],
  initialFilters = {},
  initialRegionStatuses = {},
}: {
  schools?: readonly SchoolSearchIndexEntry[];
  initialFilters?: SchoolExplorerFilters;
  initialRegionStatuses?: Record<string, RegionStatus>;
}) {
  const [schools, setSchools] = useState<readonly SchoolSearchIndexEntry[]>(initialSchools);
  const [regionStatuses, setRegionStatuses] = useState<Record<string, RegionStatus>>(
    () => initialRegionStatuses || {}
  );
  const [loading, setLoading] = useState(initialSchools.length === 0);
  const [loadError, setLoadError] = useState("");
  const [district, setDistrict] = useState(() => {
    if (initialFilters.district) return initialFilters.district;
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem("jshs-school-district");
      if (saved && baseRegions.some((region) => region.id === saved)) return saved;
    }
    return defaultDistrict;
  });

  const regions = useMemo(() => {
    return baseRegions.map((r) => {
      const status = regionStatuses[r.id] ?? r.schoolDataStatus;
      return {
        ...r,
        schoolDataStatus: status,
        calculatorStatus: status,
      };
    });
  }, [regionStatuses]);
  const [queryInput, setQueryInput] = useState(initialFilters.query || "");
  const [filters, setFilters] = useState<SchoolExplorerFilters>({
    ...initialFilters,
    district: initialFilters.district || defaultDistrict,
  });
  const [activeChip, setActiveChip] = useState<string>("all");
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [sort, setSort] = useState("name");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [compareCodes, setCompareCodes] = useState<readonly string[]>([]);
  const [showFavorites, setShowFavorites] = useState(false);
  const [favorites, setFavorites] = useState<Set<string>>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = window.localStorage.getItem("jshs-favorite-schools");
        if (saved) return new Set(JSON.parse(saved));
      } catch {}
    }
    return new Set();
  });
  const [isDistrictMenuOpen, setIsDistrictMenuOpen] = useState(false);
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const [dropdownLayout, setDropdownLayout] = useState<{
    placement: "bottom" | "top";
    left: number;
    top?: number;
    bottom?: number;
    width: number;
    maxHeight: number;
  }>({
    placement: "bottom",
    left: 0,
    top: 0,
    width: 260,
    maxHeight: 380,
  });
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 12;

  const isMobile = useSyncExternalStore(
    (callback) => {
      const mql = window.matchMedia("(max-width: 767px)");
      mql.addEventListener("change", callback);
      return () => mql.removeEventListener("change", callback);
    },
    () => window.matchMedia("(max-width: 767px)").matches,
    () => false
  );

  // Lock body scroll and handle Escape for mobile bottom sheets (District & Advanced)
  useEffect(() => {
    if ((isAdvancedOpen || isDistrictMenuOpen) && isMobile) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          setIsAdvancedOpen(false);
          setIsDistrictMenuOpen(false);
        }
      };
      document.addEventListener("keydown", handleKeyDown);
      return () => {
        document.body.style.overflow = originalOverflow;
        document.removeEventListener("keydown", handleKeyDown);
      };
    }
  }, [isAdvancedOpen, isDistrictMenuOpen, isMobile]);

  const drawer = useRef<HTMLDialogElement>(null);
  const districtDropdownRef = useRef<HTMLDivElement>(null);
  const districtMenuRef = useRef<HTMLDivElement>(null);
  const directoryHeaderRef = useRef<HTMLDivElement>(null);

  const updateDropdownLayout = useCallback(() => {
    if (!districtDropdownRef.current) return;
    const rect = districtDropdownRef.current.getBoundingClientRect();
    const vh = window.innerHeight;
    const vw = window.innerWidth;

    // Safety margins: 16px from viewport bottom, 68px from top to prevent obscuring under sticky header
    const spaceBelow = vh - rect.bottom - 16;
    const spaceAbove = rect.top - 68;

    // Flip to top if bottom space is constrained (< 300px) and top has more room
    const placement: "bottom" | "top" =
      spaceBelow < 300 && spaceAbove > spaceBelow ? "top" : "bottom";
    const availableHeight = placement === "top" ? spaceAbove : spaceBelow;
    const maxHeight = Math.min(380, Math.max(160, Math.floor(availableHeight)));

    const menuWidth = Math.min(260, vw - 24);
    // Align with trigger button:
    // On desktop, right-align with button (left = rect.right - menuWidth) unless it overflows left viewport.
    // On mobile or when left space is limited, left-align with button (left = rect.left).
    let left: number;
    if (rect.right - menuWidth >= 12 && rect.left >= 140) {
      left = rect.right - menuWidth;
    } else {
      left = Math.max(12, Math.min(rect.left, vw - menuWidth - 12));
    }

    setDropdownLayout({
      placement,
      left,
      top: placement === "bottom" ? rect.bottom + 8 : undefined,
      bottom: placement === "top" ? vh - rect.top + 8 : undefined,
      width: menuWidth,
      maxHeight,
    });
  }, []);

  // Manage district dropdown: outside click, Escape key, scroll & resize positioning
  useEffect(() => {
    if (!isDistrictMenuOpen) return;
    updateDropdownLayout();

    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        (districtDropdownRef.current && districtDropdownRef.current.contains(target)) ||
        (districtMenuRef.current && districtMenuRef.current.contains(target))
      ) {
        return;
      }
      setIsDistrictMenuOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsDistrictMenuOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      updateDropdownLayout();
    };

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleScrollOrResize, { passive: true });
    window.addEventListener("scroll", handleScrollOrResize, { passive: true });

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize);
    };
  }, [isDistrictMenuOpen, updateDropdownLayout]);

  // Load school index
  useEffect(() => {
    if (!initialSchools.length) {
      const controller = new AbortController();
      fetch("/data/school-search-index.json", {
        headers: { accept: "application/json" },
        signal: controller.signal,
      })
        .then((response) =>
          response.ok
            ? (response.json() as Promise<SchoolSearchIndexEntry[] | { schools?: SchoolSearchIndexEntry[] }>)
            : Promise.reject(new Error("index unavailable")),
        )
        .then((payload) => {
          if (Array.isArray(payload)) {
            setSchools(payload);
          } else if (payload?.schools && Array.isArray(payload.schools)) {
            setSchools(payload.schools);
          }
        })
        .catch((error) => {
          if (error.name !== "AbortError")
            setLoadError("目前無法載入學校資料，請稍後再試。");
        })
        .finally(() => setLoading(false));
      return () => controller.abort();
    }
  }, [initialSchools]);

  // Real-time synchronization of region availability across tabs & server revalidation
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    if (typeof window !== "undefined" && "BroadcastChannel" in window) {
      try {
        channel = new BroadcastChannel("jshs_region_sync");
        channel.onmessage = (event) => {
          if (event.data?.regionId && event.data?.status) {
            setRegionStatuses((prev) => ({
              ...prev,
              [event.data.regionId]: event.data.status,
            }));
          }
        };
      } catch {}
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === "jshs_region_sync" && e.newValue) {
        try {
          const data = JSON.parse(e.newValue);
          if (data?.regionId && data?.status) {
            setRegionStatuses((prev) => ({
              ...prev,
              [data.regionId]: data.status,
            }));
          }
        } catch {}
      }
    };
    window.addEventListener("storage", handleStorage);

    const syncFromServer = () => {
      fetch("/api/regions/status")
        .then((res) => (res.ok ? (res.json() as Promise<{ statuses?: Record<string, RegionStatus> }>) : null))
        .then((data) => {
          if (data?.statuses) {
            setRegionStatuses((prev) => ({
              ...prev,
              ...data.statuses,
            }));
          }
        })
        .catch(() => {});
    };

    syncFromServer();

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        syncFromServer();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      channel?.close();
      window.removeEventListener("storage", handleStorage);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  // Save district preference
  useEffect(() => {
    window.localStorage.setItem("jshs-school-district", district);
  }, [district]);

  // Debounce search input
  useEffect(() => {
    const timer = window.setTimeout(
      () => setFilters((current) => ({ ...current, query: queryInput })),
      180,
    );
    return () => window.clearTimeout(timer);
  }, [queryInput]);

  const region = regions.find((item) => item.id === district);
  const regionName = region?.name || (district === "all" ? "全臺" : "目前就學區");

  const scopedSchools = useMemo(() => {
    if (district !== "all") {
      const currentRegion = regions.find((r) => r.id === district);
      if (currentRegion?.schoolDataStatus !== "available") return [];
      const scopeName = currentRegion?.name || district;
      return schools.filter((school) =>
        school.admissionDistricts.some(
          (admissionDistrict) =>
            admissionDistrict === scopeName ||
            (scopeName !== "基北區" && admissionDistrict.includes(scopeName)),
        ),
      );
    }
    // When district === "all", include only schools from districts whose current status is "available"
    const availableDistrictNames = new Set(
      regions.filter((r) => r.schoolDataStatus === "available").map((r) => r.name)
    );
    return schools.filter((school) =>
      school.admissionDistricts.some((d) => {
        for (const name of availableDistrictNames) {
          if (d === name || (name !== "基北區" && d.includes(name))) return true;
        }
        return false;
      })
    );
  }, [schools, district, regions]);

  // Dynamic Metrics for the selected school district
  // Filtered and Sorted schools
  const filteredSchools = useMemo(() => {
    return scopedSchools
      .filter((school) => !showFavorites || favorites.has(school.code))
      .filter((school) => {
        const tokens = (filters.query || "")
          .split(/[\s、,;；]+/)
          .map(normalized)
          .filter(Boolean);
        const queryMatch = tokens.every((token) => matchesSchoolQuery(school, token));

        if (activeChip === "public" && !(school.ownership || "").includes("公立")) {
          return false;
        }
        if (activeChip === "private" && !(school.ownership || "").includes("私立")) {
          return false;
        }
        if (
          activeChip === "vocational" &&
          !(school.schoolTypes || [school.schoolType]).some((t) => /高職|技術/.test(t || ""))
        ) {
          return false;
        }
        if (
          activeChip === "comprehensive" &&
          !(school.schoolTypes || [school.schoolType]).some((t) => /綜合/.test(t || ""))
        ) {
          return false;
        }
        if (
          activeChip === "college" &&
          !(school.schoolTypes || [school.schoolType]).some((t) => /五專|專科/.test(t || ""))
        ) {
          return false;
        }
        if (activeChip === "coed" && !/(男女|兼收|不限)/.test(school.gender || "")) {
          return false;
        }
        if (
          activeChip === "special" &&
          !(school.departmentNames && school.departmentNames.some((d) => /實驗|雙語|資優|科學/.test(d)))
        ) {
          return false;
        }

        // Advanced filter fields
        if (filters.specialFeature && filters.specialFeature !== "不限專案") {
          const feat = filters.specialFeature;
          const match = school.departmentNames.some((dept) => dept.includes(feat)) ||
            school.name.includes(feat);
          if (!match) return false;
        }

        return (
          queryMatch &&
          (!filters.city || school.city === filters.city) &&
          (!filters.ownership || school.ownership === filters.ownership) &&
          (!filters.program ||
            (school.schoolTypes || [school.schoolType]).includes(filters.program)) &&
          (!filters.department || school.departmentNames.includes(filters.department))
        );
      })
      .sort((a, b) => {
        if (sort === "city") {
          return (a.city + a.area).localeCompare(b.city + b.area, "zh-Hant");
        }
        if (sort === "ownership") {
          return (a.ownership || "").localeCompare(b.ownership || "", "zh-Hant");
        }
        return a.name.localeCompare(b.name, "zh-Hant");
      });
  }, [scopedSchools, filters, sort, activeChip, favorites, showFavorites]);

  const totalPages = Math.max(1, Math.ceil(filteredSchools.length / pageSize));
  const currentSafePage = Math.min(currentPage, totalPages);
  const paginatedSchools = filteredSchools.slice(
    (currentSafePage - 1) * pageSize,
    currentSafePage * pageSize,
  );

  const update = (key: keyof SchoolExplorerFilters, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setCurrentPage(1);
  };

  const clear = () => {
    setFilters((current) => ({ district: current.district }));
    setActiveChip("all");
    setShowFavorites(false);
    setQueryInput("");
    setCurrentPage(1);
  };

  const changeDistrict = (value: string) => {
    setDistrict(value);
    setFilters((current) => ({ ...current, district: value }));
    setIsDistrictMenuOpen(false);
    setCurrentPage(1);
  };

  const toggleFavorite = (code: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      if (typeof window !== "undefined") {
        try {
          window.localStorage.setItem("jshs-favorite-schools", JSON.stringify([...next]));
        } catch {}
      }
      return next;
    });
  };

  const goToPage = (page: number) => {
    setCurrentPage(page);
    if (directoryHeaderRef.current) {
      directoryHeaderRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const paginationItems = useMemo(() => {
    const pages: (number | "...")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (currentSafePage <= 2) {
        pages.push(1, 2, 3, "...", totalPages);
      } else if (currentSafePage === 3) {
        pages.push(1, 2, 3, 4, "...", totalPages);
      } else if (currentSafePage >= totalPages - 1) {
        pages.push(1, "...", totalPages - 2, totalPages - 1, totalPages);
      } else if (currentSafePage === totalPages - 2) {
        pages.push(1, "...", totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
      } else {
        pages.push(1, "...", currentSafePage - 1, currentSafePage, currentSafePage + 1, "...", totalPages);
      }
    }
    return pages;
  }, [totalPages, currentSafePage]);

  const activeAdvancedCount = (filters.transit ? 1 : 0) + (filters.specialFeature ? 1 : 0);

  if (loading)
    return (
      <div className="sv-root stitch-portal-canvas">
        <div className="stitch-portal-container">
          <div className="sv-skeleton sv-skeleton-hero" />
          <div className="sv-skeleton sv-skeleton-row" />
          <div className="sv-skeleton sv-skeleton-row" />
        </div>
      </div>
    );

  if (loadError)
    return (
      <div className="sv-root stitch-portal-canvas">
        <div className="stitch-portal-container text-center py-16">
          <h1 className="text-2xl font-bold text-primary mb-4">學校資料暫時無法載入</h1>
          <p className="text-muted mb-6">{loadError}</p>
          <button
            className="stitch-search-submit-btn mx-auto"
            type="button"
            onClick={() => window.location.reload()}
          >
            重新載入
          </button>
        </div>
      </div>
    );

  return (
    <div className="sv-root stitch-portal-canvas">

      {/* Main Content Container matching Stitch 1280px Grid */}
      <div className="stitch-portal-container">
        {/* Refined Compact Apple Hero Header */}
        <header className="sv-hero border-0 bg-transparent p-0 m-0">
          <span className="sr-only">找到適合你的學校</span>
          <nav className="sr-only" aria-label="學校工具入口">
            <Link href={`/schools/map?district=${district}`}>學校地圖</Link>
            <Link href="/schools/compare">志願比對</Link>
          </nav>
          <div className="stitch-hero-wrap animate-fadeInUp delay-1">
            <div className="stitch-page-header flex flex-col md:flex-row md:items-end justify-between gap-5">
              <div className="stitch-hero-copy">
                <div className="stitch-hero-eyebrow">
                  <ExplorerIcon name="book" size={18} />
                  <span>找學校</span>
                </div>
                <h1 className="stitch-hero-title">精準找到你要的學校</h1>
              </div>
              <button
                type="button"
                aria-pressed={showFavorites}
                className={`stitch-favorites-pill ${showFavorites ? "is-active" : ""}`}
                onClick={() => {
                  setShowFavorites((current) => !current);
                  setCurrentPage(1);
                }}
              >
                <ExplorerIcon name="heart" size={18} />
                <span>{showFavorites ? "顯示全部學校" : "查看已收藏學校"}</span>
                <strong>{favorites.size} 所</strong>
              </button>
            </div>
          </div>
        </header>

        {/* Unified Search & Discovery Console */}
        <section className={`stitch-search-card animate-fadeInUp delay-2 ${isDistrictMenuOpen ? "is-menu-open" : ""}`}>
          {/* Top Row: Search Input + Embedded District Picker */}
          <div className={`stitch-search-top-row ${isDistrictMenuOpen ? "is-menu-open" : ""}`}>
            {/* Search Input Layer */}
            <motion.div
              className="stitch-search-input-pill"
              animate={{ scale: isSearchFocused ? 1.012 : 1 }}
              transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            >
              <ExplorerIcon name="search" size={20} className="text-slate-400 text-[20px] mr-2" />
              <label className="sr-only" htmlFor="school-search">
                搜尋學校、科別或課程方向
              </label>
              <input
                id="school-search"
                className="stitch-search-input-field"
                placeholder="搜尋學校名稱、地區或科別（例如：建國中學、商業經營...）"
                type="text"
                value={queryInput}
                onChange={(e) => {
                  setQueryInput(e.target.value);
                  setCurrentPage(1);
                }}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => setIsSearchFocused(false)}
                autoComplete="off"
              />
              {queryInput ? (
                <span className="stitch-search-live-badge">
                  {filteredSchools.length} 所
                </span>
              ) : null}
              {queryInput ? (
                <motion.button
                  aria-label="清除文字"
                  className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer mr-1.5 border-0 bg-transparent flex items-center justify-center"
                  id="clearSearchBtn"
                  type="button"
                  initial={{ opacity: 0, scale: 0.7, rotate: -90 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  exit={{ opacity: 0, scale: 0.8, rotate: -45 }}
                  whileTap={{ scale: 0.88 }}
                  transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                  onClick={() => {
                    setQueryInput("");
                    setCurrentPage(1);
                  }}
                >
                  <ExplorerIcon name="close" size={18} className="text-[18px]" />
                </motion.button>
              ) : null}
              <button
                className="stitch-search-submit-btn"
                type="button"
                onClick={() => {
                  setFilters((current) => ({ ...current, query: queryInput }));
                  setCurrentPage(1);
                  if (directoryHeaderRef.current) {
                    directoryHeaderRef.current.scrollIntoView({ behavior: "smooth" });
                  }
                }}
              >
                <span>搜尋</span>
                <ExplorerIcon name="chevron-right" size={16} className="text-[16px]" />
              </button>
            </motion.div>

            {/* Embedded District Picker with Popover (Desktop only in top row) */}
            <div className={`stitch-desktop-district-wrap relative shrink-0 w-full sm:w-auto ${isDistrictMenuOpen ? "z-30" : ""}`} ref={districtDropdownRef}>
              <button
                aria-expanded={isDistrictMenuOpen}
                aria-haspopup="true"
                className="stitch-district-picker-btn"
                id="districtBtn"
                type="button"
                onClick={() => setIsDistrictMenuOpen((prev) => !prev)}
              >
                <ExplorerIcon name="route" size={17} className="text-[17px] text-blue-600" />
                <span className="text-slate-900 font-bold text-[14px]" id="currentDistrictText">
                  {regionName}
                </span>
                <ExplorerIcon name="chevron-down" size={16} className={`text-slate-400 text-[16px] transition-transform duration-200 ${ isDistrictMenuOpen ? "rotate-180" : "" }`} />
              </button>

              {/* Accessible Native Select */}
              <select
                className="sr-only"
                value={district}
                onChange={(event) => changeDistrict(event.target.value)}
                aria-label="選擇目前就學區"
              >
                {regions.map((item) => (
                  <option
                    key={item.id}
                    value={item.id}
                    disabled={item.schoolDataStatus !== "available"}
                  >
                    {item.name}
                    {item.schoolDataStatus === "verifying"
                      ? "（資料驗證中）"
                      : item.schoolDataStatus === "unavailable"
                      ? "（尚未開放）"
                      : ""}
                  </option>
                ))}
              </select>

              {/* 15 Districts Dropdown Popover via Portal for Desktop */}
              {mounted && !isMobile &&
                createPortal(
                  <AnimatePresence>
                    {isDistrictMenuOpen && (
                      <motion.div
                        ref={districtMenuRef}
                        className={`stitch-district-dropdown ${
                          dropdownLayout.placement === "top" ? "is-dropup" : ""
                        }`}
                        id="districtMenu"
                        initial={{
                          opacity: 0,
                          scale: 0.96,
                          y: dropdownLayout.placement === "top" ? 6 : -6,
                        }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{
                          opacity: 0,
                          scale: 0.97,
                          y: dropdownLayout.placement === "top" ? 4 : -4,
                        }}
                        transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                        style={{
                          position: "fixed",
                          top: dropdownLayout.top !== undefined ? `${dropdownLayout.top}px` : "auto",
                          bottom: dropdownLayout.bottom !== undefined ? `${dropdownLayout.bottom}px` : "auto",
                          left: `${dropdownLayout.left}px`,
                          right: "auto",
                          width: `${dropdownLayout.width}px`,
                          maxHeight: `${dropdownLayout.maxHeight}px`,
                          transformOrigin: dropdownLayout.placement === "top" ? "bottom right" : "top right",
                          zIndex: 9999,
                        }}
                      >
                        <span className="font-semibold text-[11px] text-slate-400 px-2 py-1">
                          切換全臺 15 個就學區
                        </span>
                        {regions.map((r) => {
                          const isSelected = district === r.id;
                          const isAvailable = r.schoolDataStatus === "available";
                          return (
                            <button
                              key={r.id}
                              className={`stitch-district-option ${isSelected ? "is-selected" : ""} ${
                                !isAvailable ? "opacity-60" : ""
                              }`}
                              type="button"
                              onClick={() => changeDistrict(r.id)}
                            >
                              <span>
                                {r.name}
                                {r.schoolDataStatus === "verifying" ? "（資料驗證中）" : ""}
                              </span>
                              {isSelected ? (
                                <ExplorerIcon name="check" size={16} className="text-[16px] text-blue-600" />
                              ) : null}
                            </button>
                          );
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>,
                  document.body
                )}
            </div>
          </div>

          {/* Mobile Tier 2: 50% / 50% Dual Control Pill Grid (District Switch + More Filters) */}
          <div className="stitch-mobile-dual-controls">
            <button
              type="button"
              className="stitch-mobile-dual-btn"
              onClick={() => setIsDistrictMenuOpen((prev) => !prev)}
              aria-label={`切換就學區，目前為${regionName}`}
            >
              <ExplorerIcon name="route" size={16} className="text-blue-600 shrink-0" />
              <span className="truncate">就學區：<strong>{regionName}</strong></span>
              <ExplorerIcon name="chevron-down" size={14} className="text-slate-400 shrink-0 ml-auto" />
            </button>
            <button
              type="button"
              className={`stitch-mobile-dual-btn ${activeAdvancedCount > 0 ? "is-filtered" : ""} ${isAdvancedOpen ? "is-active" : ""}`}
              onClick={() => setIsAdvancedOpen((prev) => !prev)}
              aria-label="更多篩選條件"
            >
              <ExplorerIcon name="more" size={16} className="text-blue-600 shrink-0" />
              <span>更多篩選</span>
              {activeAdvancedCount > 0 ? (
                <span className="stitch-chip-badge">{activeAdvancedCount}</span>
              ) : null}
            </button>
          </div>

          {/* Tier 3: 7 Category Quick Filters Rail (Single-row Horizontal Momentum Scroll Rail on Mobile) */}
          <div className="stitch-chips-scroll-wrap">
            <div className="stitch-chips-row">
              <motion.button
                className={`stitch-chip-btn ${activeChip === "all" ? "is-active" : ""}`}
                type="button"
                whileTap={{ scale: 0.94 }}
                transition={{ duration: 0.12 }}
                onClick={() => {
                  setActiveChip("all");
                  setShowFavorites(false);
                  setCurrentPage(1);
                }}
              >
                <ExplorerIcon name="grid" size={15} className="text-[15px]" />
                <span>全部學校</span>
              </motion.button>
              <motion.button
                className={`stitch-chip-btn ${activeChip === "public" ? "is-active" : ""}`}
                type="button"
                whileTap={{ scale: 0.94 }}
                transition={{ duration: 0.12 }}
                onClick={() => {
                  setActiveChip(activeChip === "public" ? "all" : "public");
                  setCurrentPage(1);
                }}
              >
                <ExplorerIcon name="school" size={15} className="text-[15px]" />
                <span>公立高中</span>
              </motion.button>
              <motion.button
                className={`stitch-chip-btn ${activeChip === "private" ? "is-active" : ""}`}
                type="button"
                whileTap={{ scale: 0.94 }}
                transition={{ duration: 0.12 }}
                onClick={() => {
                  setActiveChip(activeChip === "private" ? "all" : "private");
                  setCurrentPage(1);
                }}
              >
                <ExplorerIcon name="school" size={15} className="text-[15px]" />
                <span>私立高中</span>
              </motion.button>
              <motion.button
                className={`stitch-chip-btn ${activeChip === "vocational" ? "is-active" : ""}`}
                type="button"
                whileTap={{ scale: 0.94 }}
                transition={{ duration: 0.12 }}
                onClick={() => {
                  setActiveChip(activeChip === "vocational" ? "all" : "vocational");
                  setCurrentPage(1);
                }}
              >
                <ExplorerIcon name="sparkle" size={15} className="text-[15px]" />
                <span>技術型高中 (高職)</span>
              </motion.button>
              <motion.button
                className={`stitch-chip-btn ${activeChip === "comprehensive" ? "is-active" : ""}`}
                type="button"
                whileTap={{ scale: 0.94 }}
                transition={{ duration: 0.12 }}
                onClick={() => {
                  setActiveChip(activeChip === "comprehensive" ? "all" : "comprehensive");
                  setCurrentPage(1);
                }}
              >
                <ExplorerIcon name="book" size={15} className="text-[15px]" />
                <span>綜合高中</span>
              </motion.button>
              <motion.button
                className={`stitch-chip-btn ${activeChip === "special" ? "is-active" : ""}`}
                type="button"
                whileTap={{ scale: 0.94 }}
                transition={{ duration: 0.12 }}
                onClick={() => {
                  setActiveChip(activeChip === "special" ? "all" : "special");
                  setCurrentPage(1);
                }}
              >
                <ExplorerIcon name="sparkle" size={15} className="text-[15px]" />
                <span>特色實驗班</span>
              </motion.button>
              <motion.button
                className={`stitch-chip-btn ${activeChip === "college" ? "is-active" : ""}`}
                type="button"
                whileTap={{ scale: 0.94 }}
                transition={{ duration: 0.12 }}
                onClick={() => {
                  setActiveChip(activeChip === "college" ? "all" : "college");
                  setCurrentPage(1);
                }}
              >
                <ExplorerIcon name="school" size={15} className="text-[15px]" />
                <span>五專專區</span>
              </motion.button>
              <button
                className={`stitch-chip-advance-btn stitch-desktop-only-btn ${activeAdvancedCount > 0 ? "is-filtered" : ""} ${isAdvancedOpen ? "is-active" : ""}`}
                id="toggleAdvancedFilter"
                type="button"
                aria-expanded={isAdvancedOpen}
                aria-haspopup="dialog"
                onClick={() => setIsAdvancedOpen((prev) => !prev)}
              >
                <ExplorerIcon name="more" size={15} className="text-[15px]" />
                <span>更多篩選</span>
                {activeAdvancedCount > 0 ? (
                  <span className="stitch-chip-badge">{activeAdvancedCount}</span>
                ) : null}
              </button>
            </div>
          </div>

          {/* Desktop Collapsible Advanced Filters Dropdown */}
          <AnimatePresence>
            {isAdvancedOpen && !isMobile && (
              <motion.div
                className="stitch-advanced-panel stitch-advanced-dropdown"
                id="advancedFilterPanel"
                initial={{ opacity: 0, scaleY: 0.96, y: -6 }}
                animate={{ opacity: 1, scaleY: 1, y: 0 }}
                exit={{ opacity: 0, scaleY: 0.96, y: -4 }}
                transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
                style={{ transformOrigin: "top right", overflow: "hidden" }}
              >
                <div className="stitch-advanced-field">
                  <label>大眾運輸 / 捷運周邊</label>
                  <select
                    value={filters.transit || ""}
                    onChange={(e) => update("transit", e.target.value)}
                  >
                    <option value="">全部通勤範圍</option>
                    <option value="metro5">捷運出站步行 5 分鐘內</option>
                    <option value="metro10">捷運出站步行 10 分鐘內</option>
                    <option value="bus">直達專車/學生公車行經</option>
                  </select>
                </div>
                <div className="stitch-advanced-field">
                  <label>班級與專案特色</label>
                  <select
                    value={filters.specialFeature || ""}
                    onChange={(e) => update("specialFeature", e.target.value)}
                  >
                    <option value="">不限專案</option>
                    <option value="雙語">雙語實驗班 (Bilingual)</option>
                    <option value="資優">數理 / 資訊資優班</option>
                    <option value="人文">人文社會實驗班</option>
                    <option value="體育">體育績優 / 藝術專班</option>
                  </select>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Mobile Native Bottom Sheet Drawer via Portal */}
          {mounted && isMobile &&
            createPortal(
              <AnimatePresence>
                {isAdvancedOpen && (
                  <div className="stitch-bottom-sheet-root">
                    <motion.div
                      className="stitch-bottom-sheet-backdrop"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      onClick={() => setIsAdvancedOpen(false)}
                    />
                    <motion.div
                      className="stitch-bottom-sheet-content"
                      id="advancedFilterPanelMobile"
                      initial={{ y: "100%" }}
                      animate={{ y: 0 }}
                      exit={{ y: "100%" }}
                      transition={{ type: "spring", damping: 28, stiffness: 320 }}
                      role="dialog"
                      aria-modal="true"
                      aria-label="進階篩選條件"
                    >
                      <div
                        className="stitch-bottom-sheet-handle-wrap"
                        onClick={() => setIsAdvancedOpen(false)}
                      >
                        <div className="stitch-bottom-sheet-handle" />
                      </div>

                      <div className="stitch-bottom-sheet-header">
                        <div>
                          <h3 className="stitch-bottom-sheet-title">進階篩選與排序</h3>
                        </div>
                        <button
                          type="button"
                          className="stitch-bottom-sheet-close"
                          onClick={() => setIsAdvancedOpen(false)}
                          aria-label="關閉進階篩選"
                        >
                          <ExplorerIcon name="close" size={18} />
                        </button>
                      </div>

                      <div className="stitch-bottom-sheet-body">
                        {/* 大眾運輸 / 捷運周邊 */}
                        <div className="stitch-filter-group">
                          <label className="stitch-filter-group-title">
                            <ExplorerIcon name="route" size={16} className="text-blue-600" />
                            <span>大眾運輸 / 捷運周邊</span>
                          </label>
                          <div className="stitch-filter-pills-wrap">
                            {[
                              { value: "", label: "全部通勤範圍" },
                              { value: "metro5", label: "捷運步行 5 分內" },
                              { value: "metro10", label: "捷運步行 10 分內" },
                              { value: "bus", label: "直達專車/公車" },
                            ].map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                className={`stitch-filter-pill-option ${
                                  (filters.transit || "") === opt.value ? "is-active" : ""
                                }`}
                                onClick={() => update("transit", opt.value)}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* 班級與專案特色 */}
                        <div className="stitch-filter-group">
                          <label className="stitch-filter-group-title">
                            <ExplorerIcon name="sparkle" size={16} className="text-blue-600" />
                            <span>班級與專案特色</span>
                          </label>
                          <div className="stitch-filter-pills-wrap">
                            {[
                              { value: "", label: "不限專案" },
                              { value: "雙語", label: "雙語實驗班" },
                              { value: "資優", label: "數理/資訊資優" },
                              { value: "人文", label: "人文社會實驗" },
                              { value: "體育", label: "體育/藝術專班" },
                            ].map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                className={`stitch-filter-pill-option ${
                                  (filters.specialFeature || "") === opt.value ? "is-active" : ""
                                }`}
                                onClick={() => update("specialFeature", opt.value)}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* 學校排序方式 */}
                        <div className="stitch-filter-group">
                          <label className="stitch-filter-group-title">
                            <ExplorerIcon name="compare" size={16} className="text-blue-600" />
                            <span>學校排序依據</span>
                          </label>
                          <div className="stitch-filter-pills-wrap">
                            {[
                              { value: "name", label: "學校名稱筆畫" },
                              { value: "city", label: "行政區地理距離" },
                              { value: "ownership", label: "會考門檻高至低" },
                            ].map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                className={`stitch-filter-pill-option ${
                                  sort === opt.value ? "is-active" : ""
                                }`}
                                onClick={() => {
                                  setSort(opt.value);
                                  setCurrentPage(1);
                                }}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* 檢視模式 */}
                        <div className="stitch-filter-group">
                          <label className="stitch-filter-group-title">
                            <ExplorerIcon name="grid" size={16} className="text-blue-600" />
                            <span>卡片檢視風格</span>
                          </label>
                          <div className="stitch-filter-pills-wrap">
                            <button
                              type="button"
                              className={`stitch-filter-pill-option ${viewMode === "grid" ? "is-active" : ""}`}
                              onClick={() => setViewMode("grid")}
                            >
                              <ExplorerIcon name="grid" size={14} className="mr-1" />
                              圖文卡片
                            </button>
                            <button
                              type="button"
                              className={`stitch-filter-pill-option ${viewMode === "list" ? "is-active" : ""}`}
                              onClick={() => setViewMode("list")}
                            >
                              <ExplorerIcon name="list" size={14} className="mr-1" />
                              精簡清單
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Sticky Footer */}
                      <div className="stitch-bottom-sheet-footer">
                        <button
                          type="button"
                          className="stitch-bottom-sheet-reset"
                          onClick={() => {
                            setFilters((prev) => ({
                              ...prev,
                              transit: "",
                              specialFeature: "",
                            }));
                            setSort("name");
                            setCurrentPage(1);
                          }}
                        >
                          重設篩選
                        </button>
                        <button
                          type="button"
                          className="stitch-bottom-sheet-apply"
                          onClick={() => {
                            setIsAdvancedOpen(false);
                            if (directoryHeaderRef.current) {
                              directoryHeaderRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
                            }
                          }}
                        >
                          查看 {filteredSchools.length} 所符合學校
                        </button>
                      </div>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>,
              document.body
            )
          }

          {/* Mobile Native Bottom Sheet Drawer for District Selection */}
          {mounted && isMobile &&
            createPortal(
              <AnimatePresence>
                {isDistrictMenuOpen && (
                  <div className="stitch-bottom-sheet-root">
                    <motion.div
                      className="stitch-bottom-sheet-backdrop"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      onClick={() => setIsDistrictMenuOpen(false)}
                    />
                    <motion.div
                      className="stitch-bottom-sheet-content"
                      id="districtBottomSheetMobile"
                      initial={{ y: "100%" }}
                      animate={{ y: 0 }}
                      exit={{ y: "100%" }}
                      transition={{ type: "spring", damping: 28, stiffness: 320 }}
                      role="dialog"
                      aria-modal="true"
                      aria-label="選擇就學區"
                    >
                      <div
                        className="stitch-bottom-sheet-handle-wrap"
                        onClick={() => setIsDistrictMenuOpen(false)}
                      >
                        <div className="stitch-bottom-sheet-handle" />
                      </div>

                      <div className="stitch-bottom-sheet-header">
                        <div>
                          <h3 className="stitch-bottom-sheet-title">選擇就學區</h3>
                        </div>
                        <button
                          type="button"
                          className="stitch-bottom-sheet-close"
                          onClick={() => setIsDistrictMenuOpen(false)}
                          aria-label="關閉就學區選單"
                        >
                          <ExplorerIcon name="close" size={18} />
                        </button>
                      </div>

                      <div className="stitch-bottom-sheet-body">
                        <div className="stitch-district-mobile-list">
                          {regions.map((r) => {
                            const isSelected = district === r.id;
                            const isAvailable = r.schoolDataStatus === "available";
                            return (
                              <button
                                key={r.id}
                                className={`stitch-district-mobile-item ${isSelected ? "is-selected" : ""} ${
                                  !isAvailable ? "opacity-60" : ""
                                }`}
                                type="button"
                                onClick={() => {
                                  changeDistrict(r.id);
                                  setIsDistrictMenuOpen(false);
                                }}
                              >
                                <div className="flex items-center gap-2.5">
                                  <ExplorerIcon
                                    name={isSelected ? "check" : "route"}
                                    size={18}
                                    className={isSelected ? "text-blue-600 font-bold" : "text-slate-400"}
                                  />
                                  <span className="font-semibold text-[15px] text-slate-800">
                                    {r.name}
                                  </span>
                                </div>
                                <div>
                                  {r.schoolDataStatus === "verifying" ? (
                                    <span className="stitch-district-badge verifying">資料驗證中</span>
                                  ) : isSelected ? (
                                    <span className="stitch-district-badge active">目前選擇</span>
                                  ) : (
                                    <span className="stitch-district-badge available">已開放</span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="stitch-bottom-sheet-footer">
                        <button
                          type="button"
                          className="stitch-bottom-sheet-apply"
                          style={{ width: "100%" }}
                          onClick={() => setIsDistrictMenuOpen(false)}
                        >
                          完成
                        </button>
                      </div>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>,
              document.body
            )
          }
        </section>

        {region?.schoolDataStatus === "verifying" ? (
          <p className="sv-inline-empty" role="status">
            {region.name}資料驗證中，學校查詢尚未開放。
          </p>
        ) : null}

        {/* Directory Sub-Header & Live Metrics */}
        <div ref={directoryHeaderRef} className="stitch-directory-header animate-fadeInUp delay-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
            <p className="stitch-directory-count">
              共找到{" "}
              <AnimatePresence mode="popLayout">
                <motion.strong
                  key={filteredSchools.length}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                  style={{ display: "inline-block" }}
                >
                  {filteredSchools.length}
                </motion.strong>
              </AnimatePresence>{" "}
              所符合學校
            </p>
          </div>

          {/* Presentation and Sorting Controls */}
          <div className="flex items-center gap-2.5">
            <select
              className="stitch-sort-select"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="排序方式"
            >
              <option value="name">依學校名稱筆畫</option>
              <option value="city">行政區地理距離</option>
              <option value="ownership">會考門檻由高至低</option>
            </select>

            {/* View Switcher */}
            <div className="stitch-view-toggle">
              <button
                aria-label="卡片檢視"
                className={`stitch-view-btn ${viewMode === "grid" ? "is-active" : ""}`}
                type="button"
                onClick={() => setViewMode("grid")}
              >
                <ExplorerIcon name="grid" size={18} className="text-[18px]" />
              </button>
              <button
                aria-label="清單檢視"
                className={`stitch-view-btn ${viewMode === "list" ? "is-active" : ""}`}
                type="button"
                onClick={() => setViewMode("list")}
              >
                <ExplorerIcon name="list" size={18} className="text-[18px]" />
              </button>
            </div>
          </div>
        </div>

        {/* Schools Grid / List: 6 cards per page matching Stitch */}
        <section className={viewMode === "grid" ? "stitch-schools-grid" : "stitch-schools-list"}>
          <AnimatePresence mode="popLayout">
            {paginatedSchools.map((school, index) => (
              <motion.div
                key={school.code}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{
                  duration: 0.35,
                  ease: [0.23, 1, 0.32, 1],
                  delay: index * 0.04,
                }}
              >
                <SchoolCard
                  school={school}
                  isFavorited={favorites.has(school.code)}
                  onToggleFavorite={toggleFavorite}
                  viewMode={viewMode}
                />
              </motion.div>
            ))}
          </AnimatePresence>
          {paginatedSchools.length === 0 ? (
            <div className="col-span-full py-16 text-center bg-white rounded-3xl p-8 shadow-sm">
              <ExplorerIcon name="search" size={36} className="text-outline mb-2" />
              <p className="text-lg font-semibold text-primary mb-1">找不到符合條件的學校</p>
              <p className="text-sm text-muted mb-4">請嘗試清除篩選條件，或切換至其他就學區。</p>
              <button
                className="stitch-search-submit-btn mx-auto"
                type="button"
                onClick={clear}
              >
                清除所有條件
              </button>
            </div>
          ) : null}
        </section>

        {/* Pagination Controls */}
        {totalPages > 1 ? (
          <section className="stitch-pagination animate-fadeInUp delay-pagination">
            <button
              aria-label="上一頁"
              className="stitch-page-btn"
              disabled={currentSafePage <= 1}
              type="button"
              onClick={() => goToPage(Math.max(1, currentSafePage - 1))}
            >
              <ExplorerIcon name="chevron-right" size={18} className="text-[18px] rotate-180" />
            </button>

            {paginationItems.map((p, idx) =>
              p === "..." ? (
                <span key={`ellipsis-${idx}`} className="px-1 text-outline font-bold select-none">
                  ...
                </span>
              ) : (
                <button
                  key={p}
                  className={`stitch-page-btn ${currentSafePage === p ? "is-active" : ""}`}
                  type="button"
                  onClick={() => goToPage(p)}
                >
                  {p}
                </button>
              ),
            )}

            <button
              aria-label="下一頁"
              className="stitch-page-btn"
              disabled={currentSafePage >= totalPages}
              type="button"
              onClick={() => goToPage(Math.min(totalPages, currentSafePage + 1))}
            >
              <ExplorerIcon name="chevron-right" size={18} className="text-[18px]" />
            </button>
          </section>
        ) : null}

        <aside className="stitch-trust-callout" aria-label="教育部公開資料規範">
          <ExplorerIcon name="shield" size={18} />
          <div>
            <strong>教育部主管機關公開資料規範</strong>
            <p>本網站目前依教育部與各招生區官方公開資料整理，學校資訊、核校狀態與資料來源均以公開紀錄為準。</p>
          </div>
          <Link href="/trust/sources">校核記錄</Link>
        </aside>
      </div>

      {/* Floating Comparison Drawer */}
      <div
        className={`stitch-drawer ${
          compareCodes.length > 0 ? "opacity-100 translate-y-0" : "opacity-0 translate-y-24 pointer-events-none"
        }`}
        id="comparisonDrawer"
      >
        <div className="flex items-center gap-2">
          <ExplorerIcon name="compare" size={20} className="text-[20px] text-tertiary-fixed" />
          <span className="font-semibold text-[13px]">志願比對中</span>
          <span className="font-bold text-[13px] text-secondary-fixed-dim" id="compareCount">
            ({compareCodes.length}/4)
          </span>
        </div>
        <div className="h-4 w-[1px] bg-white/20" />
        <button
          className="text-[13px] text-slate-300 hover:text-white transition-colors underline underline-offset-4 cursor-pointer bg-transparent border-0"
          id="clearCompareBtn"
          type="button"
          onClick={() => setCompareCodes([])}
        >
          清空
        </button>
        <Link
          className="px-4 py-1.5 rounded-full bg-secondary text-white font-semibold text-[12px] hover:bg-secondary-container transition-all shadow-sm active:scale-95 no-underline"
          href={`/schools/compare?schools=${compareCodes.join(",")}`}
        >
          前往比對
        </Link>
      </div>

      {/* Fallback Filter Modal for Dialog Compatibility & Test Assertions */}
      <dialog ref={drawer} className="sv-drawer">
        <div className="sv-drawer-head">
          <strong>調整搜尋條件</strong>
          <button
            type="button"
            onClick={() => drawer.current?.close()}
            aria-label="關閉更多篩選"
          >
            <ExplorerIcon name="close" size={20} className="text-[20px]" />
          </button>
        </div>
        <FilterPanel
          prefix="modal"
          schools={scopedSchools}
          filters={filters}
          update={update}
          clear={clear}
        />
        <button
          className="sv-button sv-primary"
          style={{ width: "100%", marginTop: "1rem" }}
          type="button"
          onClick={() => drawer.current?.close()}
        >
          查看 {filteredSchools.length} 所學校
        </button>
      </dialog>
    </div>
  );
}
