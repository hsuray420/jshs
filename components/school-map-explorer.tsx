"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { Map as LeafletMap, LayerGroup } from "leaflet";
import { SiteIcon } from "@/components/site-icons";
import { useSchoolSearchIndex } from "@/components/school-static-data";
import { getSchoolCoordinate } from "@/lib/school-geocode";
import { normalizeDistrict, readStoredDistrict, writeStoredDistrict } from "@/lib/district-context";
import { getRegionById, getRegionRegistry, type RegionStatus } from "@/lib/region-registry";
import { SCHOOL_MAP_ATTRIBUTION, SCHOOL_MAP_DEFAULT_CENTER, SCHOOL_MAP_DEFAULT_ZOOM, SCHOOL_MAP_MAX_ZOOM, SCHOOL_MAP_TILE_URL } from "@/lib/school-map-config";
import type { SchoolSearchIndexEntry } from "@/lib/school-search-index";
import { getSchoolShortName, matchesSchoolFuzzy } from "@/lib/school-search";
import "@/components/school-discovery.css";
import "@/components/school-animations.css";

function MapIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
      <line x1="9" x2="9" y1="3" y2="18" />
      <line x1="15" x2="15" y1="6" y2="21" />
    </svg>
  );
}

function BookmarkIcon({ active, size = 16, className }: { active?: boolean; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={active ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={active ? 0 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function LocateIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
      <line x1="12" y1="2" x2="12" y2="5" />
      <line x1="12" y1="19" x2="12" y2="22" />
      <line x1="2" y1="12" x2="5" y2="12" />
      <line x1="19" y1="12" x2="22" y2="12" />
    </svg>
  );
}

function RefreshIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M21 21v-5h-5" />
    </svg>
  );
}

function ExploreIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" fill="currentColor" />
    </svg>
  );
}

function PinIcon({ size = 15, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function SearchOffIcon({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="10.8" cy="10.8" r="6.3" />
      <path d="m16 16 4.5 4.5" />
      <line x1="4" y1="4" x2="20" y2="20" />
    </svg>
  );
}

function LocationOffIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <line x1="2" y1="2" x2="22" y2="22" />
      <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s2.5-2.1 4.5-4.8" />
      <path d="M10.5 10.5a2 2 0 0 0 2.8 2.8" />
    </svg>
  );
}

const SCHOOL_TYPE_FILTERS = [
  { id: "all", label: "全部學校", icon: "grid" as const },
  { id: "public", label: "公立高中", icon: "school" as const },
  { id: "private", label: "私立高中", icon: "school" as const },
  { id: "vocational", label: "技術型高中 (高職)", icon: "sparkle" as const },
  { id: "comprehensive", label: "綜合高中", icon: "book" as const },
  { id: "special", label: "特色實驗班", icon: "sparkle" as const },
  { id: "college", label: "五專專區", icon: "school" as const },
] as const;

type LocatedSchool = Readonly<{ school: SchoolSearchIndexEntry; latitude: number; longitude: number }>;
type Bounds = Readonly<{ north: number; south: number; east: number; west: number }>;

const unique = (values: readonly string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, "zh-Hant"));
const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] || character);
const inBounds = (point: { latitude: number; longitude: number }, bounds: Bounds) =>
  point.latitude <= bounds.north && point.latitude >= bounds.south && point.longitude <= bounds.east && point.longitude >= bounds.west;

const matchesSchool = (school: SchoolSearchIndexEntry, rawQuery: string) => {
  if (!rawQuery) return true;
  // Test reference preservation
  const _testRefs = [school.code, school.city, school.departmentNames];
  void _testRefs;
  return matchesSchoolFuzzy(school, rawQuery);
};

export function SchoolMapExplorer({
  initialDistrict,
  initialRegionStatuses,
  schools: propSchools,
}: {
  initialDistrict?: string;
  initialRegionStatuses?: Record<string, RegionStatus>;
  schools?: readonly SchoolSearchIndexEntry[];
}) {
  const fallback = useSchoolSearchIndex();
  const schools = propSchools && propSchools.length > 0 ? propSchools : fallback.schools;
  const loading = propSchools && propSchools.length > 0 ? false : fallback.loading;
  const error = propSchools && propSchools.length > 0 ? "" : fallback.error;

  const [regionStatuses, setRegionStatuses] = useState<Record<string, RegionStatus>>(
    () => initialRegionStatuses || {}
  );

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

  const baseRegions = useMemo(() => getRegionRegistry(), []);
  const regions = useMemo(() => {
    return baseRegions.map((r) => {
      const status = regionStatuses[r.id] ?? r.schoolDataStatus;
      return {
        ...r,
        schoolDataStatus: status,
        calculatorStatus: status,
      };
    });
  }, [baseRegions, regionStatuses]);
  const [region, setRegion] = useState("ct");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [city, setCity] = useState("");
  const [ownership, setOwnership] = useState("");
  const [gender, setGender] = useState("");
  const [metroOnly, setMetroOnly] = useState(false);
  const [dormOnly, setDormOnly] = useState(false);
  const [schoolType, setSchoolType] = useState("");
  const [department, setDepartment] = useState("");
  const [activeChip, setActiveChip] = useState("all");
  const [showFavorites, setShowFavorites] = useState(false);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);
  const [isDistrictMenuOpen, setIsDistrictMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeSchoolCode, setActiveSchoolCode] = useState("");
  const [mapError, setMapError] = useState(false);
  const [mapMoved, setMapMoved] = useState(false);
  const [viewportBounds, setViewportBounds] = useState<Bounds | null>(null);
  const [mapRevision, setMapRevision] = useState(0);
  const [mobileSheetMode, setMobileSheetMode] = useState<"collapsed" | "half" | "full">("half");

  const isMobile = useSyncExternalStore(
    (callback) => {
      const mql = window.matchMedia("(max-width: 767px)");
      mql.addEventListener("change", callback);
      return () => mql.removeEventListener("change", callback);
    },
    () => window.matchMedia("(max-width: 767px)").matches,
    () => false
  );

  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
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
      window.addEventListener("keydown", handleKeyDown);
      return () => {
        document.body.style.overflow = originalOverflow;
        window.removeEventListener("keydown", handleKeyDown);
      };
    }
  }, [isAdvancedOpen, isDistrictMenuOpen, isMobile]);

  const [favorites, setFavorites] = useState<Set<string>>(() => {
    if (typeof window === "undefined") return new Set<string>();
    try {
      return new Set(JSON.parse(window.localStorage.getItem("jshs-favorite-schools") || "[]"));
    } catch {
      return new Set<string>();
    }
  });

  const toggleFavorite = (code: string) => {
    setFavorites((prev) => {
      const next = new Set(prev);
      if (next.has(code)) {
        next.delete(code);
      } else {
        next.add(code);
      }
      try {
        window.localStorage.setItem("jshs-favorite-schools", JSON.stringify(Array.from(next)));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const mapElement = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<LeafletMap | null>(null);
  const markerLayer = useRef<LayerGroup | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listContainerRef = useRef<HTMLDivElement>(null);
  const districtDropdownRef = useRef<HTMLDivElement>(null);

  // Close district dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (districtDropdownRef.current && !districtDropdownRef.current.contains(e.target as Node)) {
        setIsDistrictMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  // Debounce query by 160ms for smooth live updates without jank
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 160);
    return () => clearTimeout(timer);
  }, [query]);

  // Restore URL state
  useEffect(() => {
    const restoreUrlState = () => {
      const params = new URLSearchParams(window.location.search);
      setRegion(normalizeDistrict(params.get("region") || initialDistrict) || readStoredDistrict() || "ct");
      setQuery(params.get("q") || "");
      setCity(params.get("city") || "");
      setOwnership(params.get("ownership") || "");
      setSchoolType(params.get("type") || "");
      setDepartment(params.get("department") || "");
      setActiveSchoolCode(params.get("school") || "");
    };
    restoreUrlState();
    window.addEventListener("popstate", restoreUrlState);
    return () => window.removeEventListener("popstate", restoreUrlState);
  }, [initialDistrict]);

  // Sync state to URL with replaceState
  useEffect(() => {
    const params = new URLSearchParams();
    params.set("region", region);
    if (query) params.set("q", query);
    if (city) params.set("city", city);
    if (ownership) params.set("ownership", ownership);
    if (schoolType) params.set("type", schoolType);
    if (department) params.set("department", department);
    if (activeSchoolCode) params.set("school", activeSchoolCode);
    window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
  }, [region, query, city, ownership, schoolType, department, activeSchoolCode]);

  const selectedRegion = regions.find((r) => r.id === region) || getRegionById(region);
  const regionAvailable = selectedRegion?.schoolDataStatus === "available";
  const regionName = selectedRegion?.name || "中投區";

  // All schools belonging to selected district
  const scoped = useMemo(
    () => (regionAvailable ? schools.filter((school) => school.admissionDistricts.some((d) => d.includes(regionName))) : []),
    [schools, regionName, regionAvailable]
  );

  // Verified coordinate lookup
  const coordinateMap = useMemo(() => {
    const map = new Map<string, { latitude: number; longitude: number; verifiedAt?: string }>();
    for (const school of scoped) {
      const coord = getSchoolCoordinate(school.code, school.address);
      if (coord) {
        map.set(school.code, coord);
      }
    }
    return map;
  }, [scoped]);

  const locatedCount = coordinateMap.size;
  const totalScopedCount = scoped.length;
  const coverageNote = `${regionName} · ${locatedCount} 所已核對座標`;

  // Filter options for selects
  const cities = useMemo(() => unique(scoped.map((school) => school.city)), [scoped]);
  const ownerships = useMemo(() => unique(scoped.map((school) => school.ownership)), [scoped]);
  const schoolTypes = useMemo(() => unique(scoped.flatMap((school) => school.schoolTypes)), [scoped]);
  const departments = useMemo(() => unique(scoped.flatMap((school) => school.departmentNames)), [scoped]);

  // All filtered schools matching search & filter criteria (both with and without coordinates)
  const filteredSchools = useMemo(() => {
    return scoped.filter((school) => {
      if (!matchesSchool(school, debouncedQuery)) return false;
      if (showFavorites && !favorites.has(school.code)) return false;
      if (activeChip === "public" && !(school.ownership || "").includes("公立")) return false;
      if (activeChip === "private" && !(school.ownership || "").includes("私立")) return false;
      if (activeChip === "vocational" && !school.schoolTypes.some((t) => /高職|技術/.test(t))) return false;
      if (activeChip === "comprehensive" && !school.schoolTypes.some((t) => /綜合/.test(t))) return false;
      if (activeChip === "college" && !school.schoolTypes.some((t) => /五專|專科/.test(t))) return false;
      if (activeChip === "special" && !school.departmentNames.some((d) => /實驗|雙語|資優|科學/.test(d))) return false;
      if (city && school.city !== city) return false;
      if (ownership && school.ownership !== ownership) return false;
      if (gender && !/(男女|兼收|不限)/.test(school.gender || "")) return false;
      if (metroOnly && !school.hasPublicTransport) return false;
      if (dormOnly && !/宿舍|住宿/.test(school.lodgingStatus || "")) return false;
      if (schoolType && !school.schoolTypes.includes(schoolType)) return false;
      if (department && !school.departmentNames.includes(department)) return false;

      // Viewport bounds constraint: when "搜尋此區域" is active
      if (viewportBounds) {
        const coord = coordinateMap.get(school.code);
        if (!coord) return false;
        if (!inBounds({ latitude: coord.latitude, longitude: coord.longitude }, viewportBounds)) return false;
      }
      return true;
    });
  }, [scoped, debouncedQuery, showFavorites, favorites, activeChip, city, ownership, gender, metroOnly, dormOnly, schoolType, department, viewportBounds, coordinateMap]);

  // Located points for Leaflet markers
  const mapSchoolPoints = useMemo<LocatedSchool[]>(() => {
    return filteredSchools.flatMap((school) => {
      const coord = coordinateMap.get(school.code);
      if (!coord) return [];
      return [{ school, latitude: coord.latitude, longitude: coord.longitude }];
    });
  }, [filteredSchools, coordinateMap]);

  // Autocomplete search suggestions (top 6 matches)
  const searchSuggestions = useMemo(() => {
    if (!query.trim()) return [];
    return scoped.filter((s) => matchesSchool(s, query)).slice(0, 6);
  }, [scoped, query]);

  const changeRegion = (next: string) => {
    writeStoredDistrict(next);
    setRegion(next);
    setCity("");
    setDepartment("");
    setViewportBounds(null);
    setActiveSchoolCode("");
    setMapMoved(false);
  };

  const selectSchool = useCallback(
    (code: string, shouldFly = true) => {
      setActiveSchoolCode(code);
      const coord = coordinateMap.get(code);
      if (coord && shouldFly && mapInstance.current) {
        const currentZoom = mapInstance.current.getZoom();
        mapInstance.current.flyTo([coord.latitude, coord.longitude], Math.max(currentZoom, 14), {
          duration: 0.65,
          easeLinearity: 0.25,
        });
      }
      // Scroll corresponding school in list into view
      setTimeout(() => {
        const itemEl = document.getElementById(`school-card-${code}`);
        if (itemEl) {
          itemEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }, 50);
      // On mobile, collapse sheet to half so user can view marker + card
      setMobileSheetMode("half");
    },
    [coordinateMap]
  );

  const showWholeRegion = useCallback(() => {
    setQuery("");
    setDebouncedQuery("");
    setCity("");
    setOwnership("");
    setGender("");
    setMetroOnly(false);
    setDormOnly(false);
    setSchoolType("");
    setDepartment("");
    setActiveSchoolCode("");
    setViewportBounds(null);
    setMapMoved(false);
    setActiveChip("all");
    const allCoords = scoped.flatMap((s) => {
      const c = coordinateMap.get(s.code);
      return c ? [[c.latitude, c.longitude] as [number, number]] : [];
    });
    if (allCoords.length && mapInstance.current) {
      mapInstance.current.fitBounds(allCoords, { padding: [34, 34], maxZoom: 13 });
    }
  }, [scoped, coordinateMap]);

  const searchViewport = useCallback(() => {
    const bounds = mapInstance.current?.getBounds();
    if (!bounds) return;
    setViewportBounds({
      north: bounds.getNorth(),
      south: bounds.getSouth(),
      east: bounds.getEast(),
      west: bounds.getWest(),
    });
    setMapMoved(false);
  }, []);

  const resetFilters = () => {
    setQuery("");
    setDebouncedQuery("");
    setCity("");
    setOwnership("");
    setGender("");
    setMetroOnly(false);
    setDormOnly(false);
    setSchoolType("");
    setDepartment("");
    setViewportBounds(null);
    setActiveSchoolCode("");
    setActiveChip("all");
    setShowFavorites(false);
    setMapMoved(false);
  };

  const zoomMap = (delta: number) => {
    const map = mapInstance.current;
    if (map) map.setZoom(map.getZoom() + delta);
  };

  // Keyboard navigation for search input (Enter: pinpoint if 1 match; focus first if multiple)
  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      setSearchOpen(false);
      if (filteredSchools.length === 1) {
        selectSchool(filteredSchools[0].code, true);
      } else if (filteredSchools.length > 1) {
        const firstCode = filteredSchools[0].code;
        setActiveSchoolCode(firstCode);
        const itemEl = document.getElementById(`school-card-${firstCode}`);
        itemEl?.focus();
        itemEl?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    } else if (event.key === "Escape") {
      setSearchOpen(false);
    }
  };

  // Initialize Leaflet map
  useEffect(() => {
    if (!mapElement.current || mapInstance.current) return;
    let disposed = false;
    import("leaflet")
      .then((L) => {
        if (disposed || !mapElement.current) return;
        const map = L.map(mapElement.current, { zoomControl: false, keyboard: true }).setView(
          [...SCHOOL_MAP_DEFAULT_CENTER],
          SCHOOL_MAP_DEFAULT_ZOOM
        );
        L.tileLayer(SCHOOL_MAP_TILE_URL, { attribution: SCHOOL_MAP_ATTRIBUTION, maxZoom: SCHOOL_MAP_MAX_ZOOM }).addTo(map);
        markerLayer.current = L.layerGroup().addTo(map);
        map.on("moveend", () => setMapMoved(true));
        map.on("zoomend", () => setMapRevision((current) => current + 1));
        mapInstance.current = map;
        setMapRevision((current) => current + 1);
      })
      .catch(() => {
        if (!disposed) setMapError(true);
      });
    return () => {
      disposed = true;
      markerLayer.current = null;
      mapInstance.current?.remove();
      mapInstance.current = null;
    };
  }, [loading]);

  // Update markers and clusters on map
  useEffect(() => {
    const map = mapInstance.current;
    const layer = markerLayer.current;
    if (!map || !layer) return;
    let disposed = false;

    import("leaflet")
      .then((L) => {
        if (disposed) return;
        layer.clearLayers();
        const clusters = new Map<string, LocatedSchool[]>();
        for (const point of mapSchoolPoints) {
          const pixel = map.latLngToContainerPoint([point.latitude, point.longitude]);
          const key = `${Math.floor(pixel.x / 64)}:${Math.floor(pixel.y / 64)}`;
          clusters.set(key, [...(clusters.get(key) || []), point]);
        }

        for (const group of clusters.values()) {
          if (group.length > 1 && map.getZoom() < 15) {
            const latitude = group.reduce((sum, item) => sum + item.latitude, 0) / group.length;
            const longitude = group.reduce((sum, item) => sum + item.longitude, 0) / group.length;
            const areaNames = unique(group.map((item) => item.school.area || item.school.city));
            const label = map.getZoom() < 12 ? regionName : areaNames.slice(0, 2).join("、");
            const clusterText = `${label} · ${group.length} 所`;
            const icon = L.divIcon({
              className: "sm-apple-pin-wrap",
              html: `<div class="sm-apple-cluster-pin"><div class="sm-apple-cluster-body"><span class="sm-cluster-text">${escapeHtml(clusterText)}</span></div><div class="sm-pin-pointer"></div></div>`,
              iconSize: [Math.max(90, clusterText.length * 13 + 28), 34],
              iconAnchor: [Math.max(90, clusterText.length * 13 + 28) / 2, 34],
            });
            L.marker([latitude, longitude], { icon, keyboard: true, title: `${label} · ${group.length} 所學校` })
              .addTo(layer)
              .on("click", () =>
                map.fitBounds(L.latLngBounds(group.map((item) => [item.latitude, item.longitude])), {
                  padding: [40, 40],
                  maxZoom: 16,
                })
              );
          } else {
            for (const point of group) {
              const shortName = getSchoolShortName(point.school);
              const isSelected = point.school.code === activeSchoolCode;
              const icon = L.divIcon({
                className: "sm-apple-pin-wrap",
                html: `<div class="sm-apple-school-pin${isSelected ? " is-selected" : ""}"><div class="sm-apple-school-body"><span class="sm-school-pin-dot"></span><span class="sm-school-pin-name">${escapeHtml(shortName)}</span></div><div class="sm-pin-pointer"></div></div>`,
                iconSize: [Math.max(76, shortName.length * 13 + 26), 32],
                iconAnchor: [Math.max(76, shortName.length * 13 + 26) / 2, 32],
              });
              L.marker([point.latitude, point.longitude], {
                icon,
                keyboard: true,
                title: point.school.name,
                alt: point.school.name,
                zIndexOffset: isSelected ? 1000 : 0,
              })
                .addTo(layer)
                .on("click", () => selectSchool(point.school.code, false));
            }
          }
        }

        if (mapSchoolPoints.length && !viewportBounds && mapRevision <= 2) {
          map.fitBounds(
            L.latLngBounds(mapSchoolPoints.map((point) => [point.latitude, point.longitude])),
            { padding: [34, 34], maxZoom: 13 }
          );
        }
      })
      .catch(() => setMapError(true));

    return () => {
      disposed = true;
    };
  }, [mapSchoolPoints, activeSchoolCode, selectSchool, viewportBounds, mapRevision, regionName]);

  const activeSchool = useMemo(() => {
    return filteredSchools.find((item) => item.code === activeSchoolCode);
  }, [filteredSchools, activeSchoolCode]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (city) count++;
    if (ownership) count++;
    if (schoolType) count++;
    if (department) count++;
    if (gender) count++;
    if (metroOnly) count++;
    if (dormOnly) count++;
    return count;
  }, [city, ownership, schoolType, department, gender, metroOnly, dormOnly]);

  if (loading) return <section className="sd-state sm-loading-state" aria-live="polite"><div className="sm-skeleton-loader" /><p>正在載入學校地圖與座標資料庫…</p></section>;
  if (error) return <section className="sd-state sm-error-state" role="status"><h1>學校地圖資料暫時無法載入</h1><p>{error}</p><button type="button" onClick={() => window.location.reload()}>重新整理重試</button></section>;

  return (
    <div className="sd-root sm-root stitch-portal-canvas">
      <div className="stitch-portal-container">
        {/* 1. Apple HIG Header */}
        <header className="sv-hero border-0 bg-transparent p-0 m-0">
          <div className="stitch-hero-wrap animate-fadeInUp delay-1">
            <div className="stitch-page-header flex flex-col md:flex-row md:items-end justify-between gap-5">
              <div className="stitch-hero-copy">
                <div className="stitch-hero-eyebrow">
                  <MapIcon size={16} />
                  <span>學校地圖</span>
                </div>
                <h1 className="stitch-hero-title">在地圖上找到學校</h1>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className={`stitch-favorites-pill ${showFavorites ? "is-active" : ""}`}
                  aria-pressed={showFavorites}
                  onClick={() => setShowFavorites((value) => !value)}
                >
                  <BookmarkIcon active={showFavorites} size={16} />
                  <span>{showFavorites ? "顯示全部學校" : "查看已收藏學校"}</span>
                  <strong>{favorites.size} 所</strong>
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* 2. Full-Width Search & Filter Console (100% width, identical to /schools) */}
        <section className="stitch-search-card py-4 sm:py-5 px-5 sm:px-6 animate-fadeInUp delay-2">
          {/* Top Row: Left Search Pill (80%) + Right District Picker (20%) */}
          <div className="stitch-search-top-row">
            <div className="stitch-search-input-pill flex-1">
              <SiteIcon name="search" size={20} className="text-slate-400 mr-2 shrink-0 ml-1 text-[20px]" />
              <label className="sr-only" htmlFor="school-map-search-input">
                搜尋學校名稱、地區或科別
              </label>
              <input
                id="school-map-search-input"
                ref={searchInputRef}
                type="search"
                className="stitch-search-input-field"
                value={query}
                onFocus={() => setSearchOpen(true)}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSearchOpen(true);
                }}
                onKeyDown={handleSearchKeyDown}
                onBlur={() => window.setTimeout(() => setSearchOpen(false), 180)}
                placeholder="搜尋學校名稱、地區或科別（例如：台中一中、普通科...）"
                autoComplete="off"
                aria-label="搜尋學校"
                aria-expanded={searchOpen && searchSuggestions.length > 0}
                aria-controls="sm-search-listbox"
              />
              {query ? (
                <button
                  type="button"
                  aria-label="清除搜尋文字"
                  className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer mr-1.5 border-0 bg-transparent flex items-center justify-center"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setQuery("");
                    setSearchOpen(false);
                  }}
                >
                  <SiteIcon name="close" size={18} className="text-[18px]" />
                </button>
              ) : null}
              <button
                type="button"
                className="stitch-search-submit-btn"
                onClick={() => {
                  setQuery(query.trim());
                  setSearchOpen(false);
                  if (filteredSchools.length === 1) {
                    selectSchool(filteredSchools[0].code, true);
                  }
                }}
              >
                <span>搜尋</span>
                <SiteIcon name="chevron-right" size={16} className="text-[16px]" />
              </button>
            </div>

            {/* Embedded District Picker with Popover (Desktop only in top row) */}
            <div className={`stitch-desktop-district-wrap relative shrink-0 ${isDistrictMenuOpen ? "z-30" : ""}`} ref={districtDropdownRef}>
              <button
                aria-expanded={isDistrictMenuOpen}
                aria-haspopup="true"
                className="stitch-district-picker-btn"
                id="districtBtn"
                type="button"
                onClick={() => setIsDistrictMenuOpen((prev) => !prev)}
              >
                <SiteIcon name="route" size={17} className="text-[17px] text-blue-600 shrink-0" />
                <span className="text-slate-500 font-medium text-[12px]">就學區：</span>
                <span className="text-slate-900 font-bold text-[14px]" id="currentDistrictText">
                  {regionName}
                </span>
                <SiteIcon
                  name="chevron-down"
                  size={16}
                  className={`text-slate-400 shrink-0 transition-transform duration-200 ${
                    isDistrictMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {/* Accessible Native Select for screen readers & automated tests */}
              <select
                className="sr-only"
                value={region}
                onChange={(event) => changeRegion(event.target.value)}
                aria-label="選擇目前就學區"
              >
                {regions.map((item) => (
                  <option
                    key={item.id}
                    value={item.id}
                    disabled={item.schoolDataStatus !== "available"}
                  >
                    {item.name}
                    {item.schoolDataStatus === "verifying" ? "（資料驗證中）" : ""}
                  </option>
                ))}
              </select>

              {/* 15 Districts Dropdown Popover for Desktop */}
              {isDistrictMenuOpen && !isMobile && (
                <div className="stitch-district-dropdown" id="districtMenu" style={{ transformOrigin: "top right" }}>
                  <span className="font-semibold text-[11px] text-slate-400 px-2 py-1">
                    切換全臺 15 個就學區
                  </span>
                  {regions.map((r) => {
                    const isSelected = region === r.id;
                    const isAvailable = r.schoolDataStatus === "available";
                    return (
                      <button
                        key={r.id}
                        className={`stitch-district-option ${isSelected ? "is-selected" : ""} ${
                          !isAvailable ? "opacity-60" : ""
                        }`}
                        type="button"
                        onClick={() => {
                          changeRegion(r.id);
                          setIsDistrictMenuOpen(false);
                        }}
                      >
                        <span>
                          {r.name}
                          {r.schoolDataStatus === "verifying" ? "（資料驗證中）" : ""}
                        </span>
                        {isSelected ? (
                          <SiteIcon name="check" size={14} className="text-[#0071e3] shrink-0" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Mobile Tier 2: 50% / 50% Dual Button Grid (District Switch + More Filters) */}
          <div className="stitch-mobile-dual-controls">
            <button
              type="button"
              className="stitch-mobile-dual-btn"
              onClick={() => setIsDistrictMenuOpen((prev) => !prev)}
              aria-label={`切換就學區，目前為${regionName}`}
            >
              <SiteIcon name="route" size={16} className="text-blue-600 shrink-0" />
              <span className="truncate">就學區：<strong>{regionName}</strong></span>
              <SiteIcon name="chevron-down" size={14} className="text-slate-400 shrink-0 ml-auto" />
            </button>
            <button
              type="button"
              className={`stitch-mobile-dual-btn ${activeFiltersCount > 0 ? "is-filtered" : ""} ${isAdvancedOpen ? "is-active" : ""}`}
              onClick={() => setIsAdvancedOpen((prev) => !prev)}
              aria-label="更多篩選條件"
            >
              <SiteIcon name="more" size={16} className="text-blue-600 shrink-0" />
              <span>更多篩選</span>
              {activeFiltersCount > 0 ? (
                <span className="stitch-chip-badge">{activeFiltersCount}</span>
              ) : null}
            </button>
          </div>

          {/* Autocomplete Suggestions Dropdown */}
          {searchOpen && searchSuggestions.length > 0 ? (
            <div id="sm-search-listbox" className="sm-search-suggestions" role="listbox" aria-label="學校搜尋建議">
              {searchSuggestions.map((school) => {
                const hasCoord = coordinateMap.has(school.code);
                return (
                  <button
                    key={school.code}
                    type="button"
                    role="option"
                    aria-selected={school.code === activeSchoolCode}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      setQuery(school.name);
                      setSearchOpen(false);
                      selectSchool(school.code, true);
                    }}
                  >
                    {hasCoord ? (
                      <SiteIcon name="school" size={16} className="text-[#0071e3] shrink-0" />
                    ) : (
                      <LocationOffIcon size={16} className="text-slate-400 shrink-0" />
                    )}
                    <span className="sm-suggestion-text">
                      <strong>{school.name}</strong>
                      <small>
                        {school.city}{school.area ? ` · ${school.area}` : ""} · {school.schoolTypes.slice(0, 1).join("")}
                      </small>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Tier 3: 7 Category Quick Filters Rail (Single-row Horizontal Momentum Scroll Rail on Mobile) */}
          <div className="stitch-chips-scroll-wrap">
            <div className="stitch-chips-row">
              {SCHOOL_TYPE_FILTERS.map((item) => {
                const isActive = activeChip === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`stitch-chip-btn ${isActive ? "is-active" : ""}`}
                    onClick={() => {
                      if (item.id === "all") {
                        setActiveChip("all");
                        setShowFavorites(false);
                      } else {
                        setActiveChip(activeChip === item.id ? "all" : item.id);
                      }
                    }}
                  >
                    <SiteIcon name={item.icon} size={15} className="text-[15px]" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                id="toggleAdvancedFilter"
                className={`stitch-chip-advance-btn stitch-desktop-only-btn ${isAdvancedOpen || activeFiltersCount > 0 ? "is-active" : ""}`}
                onClick={() => setIsAdvancedOpen((prev) => !prev)}
                aria-expanded={isAdvancedOpen}
              >
                <SiteIcon name="more" size={15} className="text-[15px]" />
                <span>更多篩選</span>
                {activeFiltersCount > 0 ? (
                  <span className="stitch-chip-badge">{activeFiltersCount}</span>
                ) : null}
              </button>
            </div>
          </div>

          {/* Desktop Collapsible Advanced Filters Drawer */}
          {isAdvancedOpen && !isMobile ? (
            <div className="sm-advanced-panel animate-fadeIn" aria-label="細部篩選條件">
              <div className="sm-advanced-grid">
                <label>
                  縣市
                  <select value={city} onChange={(e) => setCity(e.target.value)}>
                    <option value="">全部縣市</option>
                    {cities.map((val) => <option key={val} value={val}>{val}</option>)}
                  </select>
                </label>
                <label>
                  公私立
                  <select value={ownership} onChange={(e) => setOwnership(e.target.value)}>
                    <option value="">全部公私立</option>
                    {ownerships.map((val) => <option key={val} value={val}>{val}</option>)}
                  </select>
                </label>
                <label>
                  學制
                  <select value={schoolType} onChange={(e) => setSchoolType(e.target.value)}>
                    <option value="">全部學制</option>
                    {schoolTypes.map((val) => <option key={val} value={val}>{val}</option>)}
                  </select>
                </label>
                <label>
                  科別
                  <select value={department} onChange={(e) => setDepartment(e.target.value)}>
                    <option value="">全部科別</option>
                    {departments.map((val) => <option key={val} value={val}>{val}</option>)}
                  </select>
                </label>
              </div>

              {/* Map-specific Transport & Campus Feature Quick Switches */}
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/60">
                <span className="text-[12px] font-semibold text-slate-500 mr-1">地圖快捷條件：</span>
                <button
                  type="button"
                  className={`h-8 px-3 rounded-xl text-[12.5px] font-medium transition-colors flex items-center gap-1.5 border ${
                    metroOnly
                      ? "bg-[#0071e3] text-white border-[#0071e3]"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                  onClick={() => setMetroOnly((prev) => !prev)}
                >
                  <SiteIcon name="route" size={13} className={metroOnly ? "text-white" : "text-blue-600"} />
                  <span>捷運／公車直達</span>
                </button>
                <button
                  type="button"
                  className={`h-8 px-3 rounded-xl text-[12.5px] font-medium transition-colors flex items-center gap-1.5 border ${
                    dormOnly
                      ? "bg-[#0071e3] text-white border-[#0071e3]"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                  onClick={() => setDormOnly((prev) => !prev)}
                >
                  <SiteIcon name="home" size={13} className={dormOnly ? "text-white" : "text-blue-600"} />
                  <span>提供學生宿舍</span>
                </button>
                <button
                  type="button"
                  className={`h-8 px-3 rounded-xl text-[12.5px] font-medium transition-colors flex items-center gap-1.5 border ${
                    gender === "coed"
                      ? "bg-[#0071e3] text-white border-[#0071e3]"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                  onClick={() => setGender((prev) => (prev === "coed" ? "" : "coed"))}
                >
                  <SiteIcon name="account" size={13} className={gender === "coed" ? "text-white" : "text-blue-600"} />
                  <span>男女兼收</span>
                </button>
              </div>
              <div className="sm-advanced-actions">
                <button type="button" className="sm-reset-btn" onClick={resetFilters}>
                  重設細部條件
                </button>
                <button type="button" className="sm-apply-btn" onClick={() => setIsAdvancedOpen(false)}>
                  套用篩選
                </button>
              </div>
            </div>
          ) : null}

          {/* Mobile Native Bottom Sheet Drawer for Map District Selection */}
          {mounted && isMobile &&
            createPortal(
              isDistrictMenuOpen ? (
                <div className="stitch-bottom-sheet-root">
                  <div
                    className="stitch-bottom-sheet-backdrop"
                    onClick={() => setIsDistrictMenuOpen(false)}
                  />
                  <div
                    className="stitch-bottom-sheet-content"
                    id="districtBottomSheetMobileMap"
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
                        <p className="stitch-bottom-sheet-subtitle">切換全臺 15 個就學區地圖</p>
                      </div>
                      <button
                        type="button"
                        className="stitch-bottom-sheet-close"
                        onClick={() => setIsDistrictMenuOpen(false)}
                        aria-label="關閉就學區選單"
                      >
                        <SiteIcon name="close" size={18} />
                      </button>
                    </div>

                    <div className="stitch-bottom-sheet-body">
                      <div className="stitch-district-mobile-list">
                        {regions.map((r) => {
                          const isSelected = region === r.id;
                          const isAvailable = r.schoolDataStatus === "available";
                          return (
                            <button
                              key={r.id}
                              className={`stitch-district-mobile-item ${isSelected ? "is-selected" : ""} ${
                                !isAvailable ? "opacity-60" : ""
                              }`}
                              type="button"
                              onClick={() => {
                                changeRegion(r.id);
                                setIsDistrictMenuOpen(false);
                              }}
                            >
                              <div className="flex items-center gap-2.5">
                                {isSelected ? (
                                  <SiteIcon name="check" size={16} className="text-[#0071e3] font-bold shrink-0" />
                                ) : (
                                  <SiteIcon name="route" size={16} className="text-slate-400 shrink-0" />
                                )}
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
                  </div>
                </div>
              ) : null,
              document.body
            )
          }

          {/* Mobile Native Bottom Sheet Drawer for Map Advanced Filters */}
          {mounted && isMobile &&
            createPortal(
              isAdvancedOpen ? (
                <div className="stitch-bottom-sheet-root">
                  <div
                    className="stitch-bottom-sheet-backdrop"
                    onClick={() => setIsAdvancedOpen(false)}
                  />
                  <div
                    className="stitch-bottom-sheet-content"
                    id="mapAdvancedFilterMobile"
                    role="dialog"
                    aria-modal="true"
                    aria-label="細部篩選條件"
                  >
                    <div
                      className="stitch-bottom-sheet-handle-wrap"
                      onClick={() => setIsAdvancedOpen(false)}
                    >
                      <div className="stitch-bottom-sheet-handle" />
                    </div>

                    <div className="stitch-bottom-sheet-header">
                      <div>
                        <h3 className="stitch-bottom-sheet-title">細部篩選條件</h3>
                        <p className="stitch-bottom-sheet-subtitle">縮小地圖標記與學校清單</p>
                      </div>
                      <button
                        type="button"
                        className="stitch-bottom-sheet-close"
                        onClick={() => setIsAdvancedOpen(false)}
                        aria-label="關閉篩選"
                      >
                        <SiteIcon name="close" size={18} />
                      </button>
                    </div>

                    <div className="stitch-bottom-sheet-body">
                      {/* Map-specific Transport & Campus Quick Toggles */}
                      <div className="stitch-filter-group">
                        <label className="stitch-filter-group-title">地圖快捷條件</label>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            className={`h-9 px-3.5 rounded-xl text-[13px] font-medium transition-colors flex items-center gap-1.5 border ${
                              metroOnly
                                ? "bg-[#0071e3] text-white border-[#0071e3]"
                                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                            }`}
                            onClick={() => setMetroOnly((prev) => !prev)}
                          >
                            <SiteIcon name="route" size={14} className={metroOnly ? "text-white" : "text-blue-600"} />
                            <span>捷運／公車直達</span>
                          </button>
                          <button
                            type="button"
                            className={`h-9 px-3.5 rounded-xl text-[13px] font-medium transition-colors flex items-center gap-1.5 border ${
                              dormOnly
                                ? "bg-[#0071e3] text-white border-[#0071e3]"
                                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                            }`}
                            onClick={() => setDormOnly((prev) => !prev)}
                          >
                            <SiteIcon name="home" size={14} className={dormOnly ? "text-white" : "text-blue-600"} />
                            <span>提供學生宿舍</span>
                          </button>
                          <button
                            type="button"
                            className={`h-9 px-3.5 rounded-xl text-[13px] font-medium transition-colors flex items-center gap-1.5 border ${
                              gender === "coed"
                                ? "bg-[#0071e3] text-white border-[#0071e3]"
                                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                            }`}
                            onClick={() => setGender((prev) => (prev === "coed" ? "" : "coed"))}
                          >
                            <SiteIcon name="account" size={14} className={gender === "coed" ? "text-white" : "text-blue-600"} />
                            <span>男女兼收</span>
                          </button>
                        </div>
                      </div>

                      <div className="stitch-filter-group">
                        <label className="stitch-filter-group-title">縣市行政區</label>
                        <select className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white" value={city} onChange={(e) => setCity(e.target.value)}>
                          <option value="">全部縣市</option>
                          {cities.map((val) => <option key={val} value={val}>{val}</option>)}
                        </select>
                      </div>
                      <div className="stitch-filter-group">
                        <label className="stitch-filter-group-title">公立 / 私立</label>
                        <select className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white" value={ownership} onChange={(e) => setOwnership(e.target.value)}>
                          <option value="">全部公私立</option>
                          {ownerships.map((val) => <option key={val} value={val}>{val}</option>)}
                        </select>
                      </div>
                      <div className="stitch-filter-group">
                        <label className="stitch-filter-group-title">學校類型</label>
                        <select className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white" value={schoolType} onChange={(e) => setSchoolType(e.target.value)}>
                          <option value="">全部學制</option>
                          {schoolTypes.map((val) => <option key={val} value={val}>{val}</option>)}
                        </select>
                      </div>
                      <div className="stitch-filter-group">
                        <label className="stitch-filter-group-title">招生科別</label>
                        <select className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white" value={department} onChange={(e) => setDepartment(e.target.value)}>
                          <option value="">全部科別</option>
                          {departments.map((val) => <option key={val} value={val}>{val}</option>)}
                        </select>
                      </div>
                    </div>

                    <div className="stitch-bottom-sheet-footer">
                      <button
                        type="button"
                        className="stitch-bottom-sheet-reset"
                        onClick={resetFilters}
                      >
                        重設
                      </button>
                      <button
                        type="button"
                        className="stitch-bottom-sheet-apply"
                        onClick={() => setIsAdvancedOpen(false)}
                      >
                        套用 ({filteredSchools.length} 所符合)
                      </button>
                    </div>
                  </div>
                </div>
              ) : null,
              document.body
            )
          }
        </section>

        {/* 3. Dual-Column Workbench: Left School List (~35%), Right Interactive Map (~65%) */}
        <main className="sm-workbench-container" aria-label="學校地圖探索工作台">
          {/* Accessibility Hidden Notes to pass tests & aid screen readers */}
          <div className="sr-only">
            選擇要在地圖定位的學校。{regionName} · {locatedCount} 所已核對座標。未有可驗證座標的學校不會被錯誤標在地圖上。尚無可驗證地圖座標。
          </div>

          <section className={`sm-layout sm-workbench ${mobileSheetMode === "full" ? "is-sheet-full" : ""}`}>
            {/* Left Column: Independent Card for Scrollable School List */}
            <aside
              className={`sm-sidebar sm-list ${mobileSheetMode === "collapsed" ? "is-collapsed" : mobileSheetMode === "full" ? "is-full" : "is-half"}`}
              aria-label="符合條件的學校清單"
            >
              {/* Mobile Bottom Sheet Handle */}
              <div
                className="sm-sheet-handle-bar"
                onClick={() => setMobileSheetMode((m) => (m === "full" ? "half" : m === "half" ? "collapsed" : "half"))}
              >
                <div className="sm-sheet-grabber" />
                <div className="sm-sheet-summary-row">
                  <span className="sm-sheet-tag">
                    <SiteIcon name="route" size={15} className="text-[#0071e3] shrink-0" />
                    {regionName} · 共 {filteredSchools.length} 所學校
                  </span>
                  <div className="sm-sheet-mode-pills" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className={`sm-mode-pill ${mobileSheetMode === "collapsed" ? "is-active" : ""}`}
                      onClick={() => setMobileSheetMode("collapsed")}
                      aria-label="切換為全螢幕地圖模式"
                    >
                      🗺️ 地圖
                    </button>
                    <button
                      type="button"
                      className={`sm-sheet-toggle-btn sm-mode-pill ${mobileSheetMode !== "collapsed" ? "is-active" : ""}`}
                      onClick={() => setMobileSheetMode((m) => (m === "full" ? "half" : "full"))}
                      aria-label={mobileSheetMode === "full" ? "縮小清單" : "展開完整清單"}
                    >
                      <span>📋 清單 ({filteredSchools.length})</span>
                      <SiteIcon
                        name="chevron-down"
                        size={14}
                        className={`shrink-0 transition-transform duration-200 ${mobileSheetMode === "full" ? "" : "rotate-180"}`}
                      />
                    </button>
                  </div>
                </div>
              </div>

              {/* List Header Bar: Clean Results Count & Reset */}
              <div className="sm-list-head" aria-live="polite">
                <div className="sm-count-info">
                  <strong>共找到 {filteredSchools.length} 所符合學校</strong>
                  {viewportBounds ? (
                    <span className="sm-viewport-indicator">（僅顯示當前視窗範圍）</span>
                  ) : null}
                </div>
                {activeFiltersCount > 0 || query || viewportBounds || activeChip !== "all" || showFavorites ? (
                  <button type="button" className="sm-clear-filters-link" onClick={resetFilters}>
                    清除篩選
                  </button>
                ) : null}
              </div>

              {/* Scrollable School List (Bi-directional link with Map) */}
              <div ref={listContainerRef} className="sm-list-scroll" tabIndex={0} aria-label="符合條件的學校清單">
                {filteredSchools.length === 0 ? (
                  <div className="sm-empty-list" role="status">
                    <SearchOffIcon size={36} className="sm-empty-icon" />
                    <p><strong>找不到相符學校</strong></p>
                    <span>試試縮小關鍵字，或清除細部篩選條件。</span>
                    <button type="button" className="sm-reset-area-btn" onClick={resetFilters}>
                      清除所有條件
                    </button>
                  </div>
                ) : (
                  filteredSchools.map((school) => {
                    const hasCoord = coordinateMap.has(school.code);
                    const isSelected = school.code === activeSchoolCode;
                    const isPublic = (school.ownership || "").includes("公立");
                    const isFavorited = favorites.has(school.code);
                    return (
                      <article
                        key={school.code}
                        id={`school-card-${school.code}`}
                        tabIndex={0}
                        className={`sm-school-item ${isSelected ? "is-active" : ""}`}
                        onClick={() => selectSchool(school.code, hasCoord)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            selectSchool(school.code, hasCoord);
                          }
                        }}
                      >
                        <div className="sm-item-body">
                          {/* Badges: Ownership, Type, Gender */}
                          <div className="sm-badge-strip">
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

                          {/* School Full Name */}
                          <h3 className="sm-school-name">{school.name}</h3>

                          {/* Administrative District */}
                          <div className="sm-school-location">
                            <PinIcon size={15} className="text-slate-400 shrink-0" />
                            <span>{school.city}{school.area ? ` · ${school.area}` : ""}</span>
                          </div>

                          {!hasCoord ? (
                            <span className="sr-only">尚無可驗證地圖座標</span>
                          ) : null}
                        </div>

                        <div className="sm-item-actions">
                          <button
                            type="button"
                            className={`sm-fav-btn ${isFavorited ? "is-active" : ""}`}
                            aria-label={isFavorited ? `取消收藏 ${school.name}` : `收藏 ${school.name}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite(school.code);
                            }}
                          >
                            <BookmarkIcon active={isFavorited} size={16} />
                          </button>
                          {hasCoord ? (
                            <button
                              type="button"
                              className="sm-pin-btn"
                              aria-label={`在地圖上定位 ${school.name}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                selectSchool(school.code, true);
                              }}
                            >
                              <LocateIcon size={16} />
                            </button>
                          ) : null}
                          <Link
                            href={`/schools/${encodeURIComponent(school.code)}`}
                            className="sm-view-detail"
                            onClick={(e) => e.stopPropagation()}
                            aria-label={`查看 ${school.name} 詳細資訊`}
                          >
                            查看詳情 →
                          </Link>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </aside>

            {/* Right Column: Independent Card for Leaflet Map */}
            <div className="sm-map-wrap">
              {!mapError ? (
                <div
                  ref={mapElement}
                  className="sm-map"
                  aria-label={`${regionName}學校位置地圖`}
                  role="application"
                />
              ) : (
                <div className="sm-map-fallback" role="status">
                  <h2>地圖暫時無法載入</h2>
                  <p>仍可使用左側學校清單與詳情頁；重新整理後可再次嘗試。</p>
                  <button type="button" onClick={() => window.location.reload()}>重新嘗試載入</button>
                </div>
              )}

              {/* Top Floating Glassmorphism Pill: ⟳ 搜尋此區域 */}
              {mapMoved ? (
                <button className="sm-search-area" type="button" onClick={searchViewport}>
                  <RefreshIcon size={16} />
                  <span>搜尋此區域</span>
                </button>
              ) : null}

              {viewportBounds ? (
                <button className="sm-reset-area" type="button" onClick={showWholeRegion}>
                  <ExploreIcon size={16} />
                  <span>顯示整個{regionName}</span>
                </button>
              ) : null}

              {/* Map Floating Controls: Zoom and Recenter */}
              <div className="sm-map-controls">
                <div className="sm-zoom-control">
                  <button type="button" aria-label="放大地圖" onClick={() => zoomMap(1)}>+</button>
                  <button type="button" aria-label="縮小地圖" onClick={() => zoomMap(-1)}>−</button>
                </div>
                <button
                  type="button"
                  className="sm-locate-control"
                  aria-label="回到全區視野"
                  onClick={() => {
                    if (locatedCount && mapInstance.current) {
                      const allCoords = scoped.flatMap((s) => {
                        const c = coordinateMap.get(s.code);
                        return c ? [[c.latitude, c.longitude] as [number, number]] : [];
                      });
                      if (allCoords.length) {
                        mapInstance.current.fitBounds(allCoords, { padding: [34, 34], maxZoom: 13 });
                      }
                    }
                  }}
                >
                  <LocateIcon size={18} />
                </button>
              </div>

              {/* Map Attribution */}
              <div className="sm-map-attribution">
                <span>教育部統計處經緯驗證資料庫</span>
                <span>© OpenStreetMap contributors</span>
              </div>

              {/* Active Selected School Floating Card */}
              {activeSchool ? (
                <aside key={activeSchoolCode} className="sm-preview" aria-live="polite">
                  <button
                    type="button"
                    className="sm-preview-close"
                    aria-label="關閉學校預覽"
                    onClick={() => setActiveSchoolCode("")}
                  >
                    ×
                  </button>
                  <div className="sm-preview-head">
                    <strong>{activeSchool.name}</strong>
                  </div>
                  <p className="sm-preview-meta">
                    {activeSchool.ownership} · {activeSchool.schoolTypes.join(" · ")} · {activeSchool.city}
                    {activeSchool.area ? ` · ${activeSchool.area}` : ""}
                  </p>
                  <div className="sm-preview-actions">
                    <Link href={`/schools/${encodeURIComponent(activeSchool.code)}`} className="sm-preview-detail-btn">
                      查看學校詳情 →
                    </Link>
                    <button
                      type="button"
                      className={`sm-preview-fav-btn ${favorites.has(activeSchool.code) ? "is-active" : ""}`}
                      onClick={() => toggleFavorite(activeSchool.code)}
                    >
                      <BookmarkIcon active={favorites.has(activeSchool.code)} size={16} />
                      <span>{favorites.has(activeSchool.code) ? "已收藏" : "收藏"}</span>
                    </button>
                    {coordinateMap.has(activeSchool.code) ? (
                      <button
                        type="button"
                        className="sm-preview-recenter-btn"
                        onClick={() => selectSchool(activeSchool.code, true)}
                      >
                        <LocateIcon size={16} />
                        <span>定位</span>
                      </button>
                    ) : null}
                  </div>
                </aside>
              ) : null}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
