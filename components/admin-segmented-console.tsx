"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { SchoolReview } from "@/db/school-review-store";
import type { DataReport } from "@/db/data-report-store";
import {
  REGIONAL_SCHOOL_SLOTS,
  SCHOOL_PHOTOS_SLOT,
  REGIONAL_PHOTO_SLOTS,
  MAP_COORDINATES_SLOT,
  REGIONAL_COORDINATE_SLOTS,
  ADMISSION_SCORES_SLOT,
  REGIONAL_ADMISSION_SLOTS,
  SENIOR_SHARES_SLOT,
  REGIONAL_SHARE_SLOTS,
  MOCK_EXAM_ANSWERS_SLOT,
  SCHEDULES_SLOT,
  SCHEDULE_TASKS_SLOT,
  GUIDE_ARTICLES_SLOT,
  GUIDE_GLOSSARY_SLOT,
  OFFICIAL_NEWS_SLOT,
  ADMISSION_GUIDES_SLOT,
  TRUST_SOURCES_SLOT,
  ADMIN_CATEGORIES,
  type AdminCategoryKey,
} from "@/lib/csv-data-registry";
import { AdminModerationQueue } from "./admin-moderation-queue";
import { AdminImageKitManager, type SchoolOption } from "./admin-imagekit-manager";

// Previews from compiled CSVs
import mockAnswersData from "@/content/schools/generated/mock-exam-answers.json";
import schedulesData from "@/content/schools/generated/schedules.json";
import scheduleTasksData from "@/content/schools/generated/schedule-tasks.json";
import guideArticlesData from "@/content/schools/generated/guide-articles.json";
import guideGlossaryData from "@/content/schools/generated/guide-glossary.json";
import officialNewsData from "@/content/schools/generated/official-news.json";
import admissionGuidesData from "@/content/schools/generated/admission-guides.json";
import trustSourcesData from "@/content/schools/generated/trust-sources.json";

export type AdminCategoryTab =
  | "schools"
  | "mock"
  | "schedules"
  | "guide"
  | "official"
  | "trust"
  | "photos"
  | "map"
  | "scores"
  | "shares";

export const GEOGRAPHIC_ZONES = [
  {
    id: "north",
    name: "北部就學區",
    tag: "基北・桃連・竹苗・宜蘭",
    districtIds: ["tp", "taoyuan-lienchiang", "hsinchu-miaoli", "ilan"],
  },
  {
    id: "central",
    name: "中部就學區",
    tag: "中投・彰化・雲林",
    districtIds: ["ct", "changhua", "yunlin"],
  },
  {
    id: "south",
    name: "南部就學區",
    tag: "嘉義・臺南・高雄・屏東",
    districtIds: ["chiayi", "tainan", "kaohsiung", "pingtung"],
  },
  {
    id: "east_islands",
    name: "東部與離島就學區",
    tag: "花蓮・臺東・澎湖・金門",
    districtIds: ["hualien", "taitung", "penghu", "kinmen"],
  },
] as const;

function broadcastRegionSync(regionId: string, status: string) {
  if (typeof window === "undefined") return;
  try {
    const timestamp = Date.now();
    if ("BroadcastChannel" in window) {
      const channel = new BroadcastChannel("jshs_region_sync");
      channel.postMessage({ regionId, status, timestamp });
      channel.close();
    }
    window.localStorage.setItem(
      "jshs_region_sync",
      JSON.stringify({ regionId, status, timestamp })
    );
  } catch {}
}

function broadcastAiSync(enabled: boolean) {
  if (typeof window === "undefined") return;
  try {
    if ("BroadcastChannel" in window) {
      const channel = new BroadcastChannel("jshs_ai_sync");
      channel.postMessage({ enabled });
      channel.close();
    }
    window.localStorage.setItem("jshs_ai_enabled", enabled ? "1" : "0");
  } catch {}
}

export function AdminSegmentedConsole({
  reviews,
  dataReportsCount,
  pendingReports = [],
  defaultTab = "schools",
  schools = [],
  initialRegionStatuses = {},
  initialAiEnabled = true,
}: {
  reviews: readonly SchoolReview[];
  dataReportsCount: number;
  pendingReports?: readonly DataReport[];
  defaultTab?: AdminCategoryTab;
  schools?: readonly SchoolOption[];
  initialRegionStatuses?: Record<string, "available" | "verifying">;
  initialAiEnabled?: boolean;
}) {
  const searchParams = useSearchParams();
  const urlTab = searchParams?.get("tab") as AdminCategoryTab | null;
  const [userTab, setUserTab] = useState<AdminCategoryTab | null>(null);

  // Schools sub-feature tab (for Category 1)
  const [schoolsSubTab, setSchoolsSubTab] = useState<"directory" | "photos" | "map" | "scores" | "shares">(
    urlTab === "photos" || urlTab === "map" || urlTab === "scores" || urlTab === "shares" ? urlTab : "directory"
  );

  // AI Assistant Toggle State
  const [aiEnabled, setAiEnabled] = useState(initialAiEnabled);
  const [togglingAi, setTogglingAi] = useState(false);

  // 15 District Status Toggle & Toast State
  const [regionStatuses, setRegionStatuses] = useState<Record<string, "available" | "verifying">>(() => {
    const map: Record<string, "available" | "verifying"> = {};
    for (const slot of REGIONAL_SCHOOL_SLOTS) {
      map[slot.id] = (initialRegionStatuses && initialRegionStatuses[slot.id]) || slot.status;
    }
    return map;
  });
  const [togglingRegionId, setTogglingRegionId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  // District status filter: "all" | "available" | "verifying"
  const [districtStatusFilter, setDistrictStatusFilter] = useState<"all" | "available" | "verifying">("all");

  const availableCount = useMemo(() => {
    return REGIONAL_SCHOOL_SLOTS.filter(
      (slot) => (regionStatuses[slot.id] || slot.status) === "available"
    ).length;
  }, [regionStatuses]);

  const verifyingCount = useMemo(() => {
    return REGIONAL_SCHOOL_SLOTS.filter(
      (slot) => (regionStatuses[slot.id] || slot.status) !== "available"
    ).length;
  }, [regionStatuses]);

  // Admission District filter: "all" | "has_data" | "empty"
  const [admissionDistrictFilter, setAdmissionDistrictFilter] = useState<"all" | "has_data" | "empty">("all");

  const admissionWithDataCount = useMemo(() => {
    return REGIONAL_ADMISSION_SLOTS.filter((slot) => slot.rowCount > 0).length;
  }, []);

  const admissionEmptyCount = useMemo(() => {
    return REGIONAL_ADMISSION_SLOTS.filter((slot) => slot.rowCount === 0).length;
  }, []);

  const totalAdmissionScoresCount = useMemo(() => {
    return REGIONAL_ADMISSION_SLOTS.reduce((acc, s) => acc + s.rowCount, 0);
  }, []);

  // Photo District filter: "all" | "has_photos" | "empty"
  const [photoDistrictFilter, setPhotoDistrictFilter] = useState<"all" | "has_photos" | "empty">("all");

  const photosWithDataCount = useMemo(() => {
    return REGIONAL_PHOTO_SLOTS.filter((slot) => slot.rowCount > 0).length;
  }, []);

  const photosEmptyCount = useMemo(() => {
    return REGIONAL_PHOTO_SLOTS.filter((slot) => slot.rowCount === 0).length;
  }, []);

  const totalPhotosCount = useMemo(() => {
    return REGIONAL_PHOTO_SLOTS.reduce((acc, s) => acc + s.rowCount, 0);
  }, []);

  // Coordinates total count
  const totalCoordsCount = useMemo(() => {
    return REGIONAL_COORDINATE_SLOTS.reduce((acc, s) => acc + s.rowCount, 0);
  }, []);

  // Shares filter and counts
  const [shareDistrictFilter, setShareDistrictFilter] = useState<"all" | "has_shares" | "empty">("all");

  const sharesWithDataCount = useMemo(() => {
    return REGIONAL_SHARE_SLOTS.filter((slot) => slot.rowCount > 0).length;
  }, []);

  const sharesEmptyCount = useMemo(() => {
    return REGIONAL_SHARE_SLOTS.filter((slot) => slot.rowCount === 0).length;
  }, []);

  const totalSharesCount = useMemo(() => {
    return REGIONAL_SHARE_SLOTS.reduce((acc, s) => acc + s.rowCount, 0);
  }, []);

  // Determine active main category
  const rawTab = userTab ?? urlTab ?? defaultTab;
  const activeTab: AdminCategoryKey = (
    ["photos", "map", "scores", "shares"].includes(rawTab)
      ? "schools"
      : ["schools", "mock", "schedules", "guide", "official", "trust"].includes(rawTab)
      ? (rawTab as AdminCategoryKey)
      : "schools"
  );

  const handleCategoryChange = (tab: AdminCategoryKey) => {
    setUserTab(tab);
    if (tab === "schools") setSchoolsSubTab("directory");
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab);
      window.history.pushState(null, "", url.toString());
    }
  };

  const handleToggleAiAssistant = async () => {
    const nextState = !aiEnabled;
    setAiEnabled(nextState);
    setTogglingAi(true);
    setToast(null);

    try {
      const res = await fetch("/api/admin/site-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "ai_assistant_enabled", value: nextState ? "1" : "0" }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        broadcastAiSync(nextState);
        setToast({
          type: "success",
          message: `✓ 已將全站「🤖 AI 小助手」切換為：${nextState ? "開啟（全站顯示）" : "關閉（全站隱藏）"}`,
        });
        setTimeout(() => setToast(null), 4000);
      } else {
        setAiEnabled(!nextState);
        setToast({
          type: "error",
          message: `AI 小助手切換失敗：${data.error || "伺服器無回應"}`,
        });
      }
    } catch (err) {
      setAiEnabled(!nextState);
      setToast({
        type: "error",
        message: `連線異常：${err instanceof Error ? err.message : "連線逾時"}`,
      });
    } finally {
      setTogglingAi(false);
    }
  };

  const handleToggleRegionStatus = async (regionId: string, currentStatus: "available" | "verifying") => {
    const nextStatus = currentStatus === "available" ? "verifying" : "available";
    setRegionStatuses((prev) => ({ ...prev, [regionId]: nextStatus }));
    setTogglingRegionId(regionId);
    setToast(null);

    try {
      const res = await fetch("/api/admin/regions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regionId, status: nextStatus }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        const slotName = REGIONAL_SCHOOL_SLOTS.find((s) => s.id === regionId)?.name || regionId;
        setToast({
          type: "success",
          message: `✓ 已將「${slotName}」狀態寫入 D1：${nextStatus === "available" ? "已啟用" : "資料驗證中"}`,
        });
        setTimeout(() => setToast(null), 4000);
        broadcastRegionSync(regionId, nextStatus);
      } else {
        setRegionStatuses((prev) => ({ ...prev, [regionId]: currentStatus }));
        setToast({
          type: "error",
          message: `更新失敗：${data.error || "伺服器無回應"}`,
        });
      }
    } catch (err) {
      setRegionStatuses((prev) => ({ ...prev, [regionId]: currentStatus }));
      setToast({
        type: "error",
        message: `更新失敗：${err instanceof Error ? err.message : "連線逾時"}`,
      });
    } finally {
      setTogglingRegionId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Apple Minimalist Overview Bar with AI Assistant Toggle & Reports */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-3 border-b border-slate-200/80">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 m-0">
            高中職就學指南 · 資料中控台
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm mt-1 mb-0">
            全站精準 6 大分類 100% 來自真實 CSV。點擊「前往 GitHub 編輯 CSV ↗」線上 Commit 觸發自動發布。
          </p>
        </div>

        {/* Global D1 Switches & Badges */}
        <div className="flex flex-wrap items-center gap-3">
          {/* AI Assistant Switch (D1 Persistent) - Single High-Contrast Capsule */}
          <button
            type="button"
            disabled={togglingAi}
            onClick={handleToggleAiAssistant}
            className={`px-3.5 py-1.5 rounded-full text-xs transition flex items-center gap-2 cursor-pointer shadow-2xs disabled:opacity-50 ${
              aiEnabled
                ? "bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold hover:bg-emerald-200"
                : "bg-white text-slate-700 border border-slate-300 font-medium hover:bg-slate-100"
            }`}
            title={aiEnabled ? "點擊將全站右下角 AI 小助手隱藏" : "點擊將全站右下角 AI 小助手開啟顯示"}
            aria-label="切換 AI 小助手顯示狀態"
          >
            <span
              className={`w-2 h-2 rounded-full inline-block ${
                aiEnabled ? "bg-emerald-600 animate-pulse" : "bg-slate-400"
              }`}
            />
            <span>
              {aiEnabled
                ? "🤖 AI 小助手：已開啟 (全站顯示)"
                : "🤖 AI 小助手：已隱藏 (點擊開啟)"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              handleCategoryChange("trust");
              setTimeout(() => {
                document.getElementById("data-reports-section")?.scrollIntoView({ behavior: "smooth" });
              }, 60);
            }}
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition shadow-2xs flex items-center gap-1.5 cursor-pointer"
          >
            <span>🚨 使用者勘誤回報</span>
            {dataReportsCount > 0 ? (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                {dataReportsCount}
              </span>
            ) : null}
          </button>
        </div>
      </div>

      {/* Global Notification Toast */}
      {toast && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold flex items-center justify-between transition-all ${
            toast.type === "success"
              ? "bg-emerald-50 text-emerald-900 border border-emerald-200"
              : "bg-rose-50 text-rose-900 border border-rose-200"
          }`}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-slate-700 ml-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* 2. Apple Segmented Control: 精準 6 大分類 (支援手機單行慣性滑動，無裁切) */}
      <div className="flex justify-start sm:justify-center overflow-x-auto w-full pb-1" style={{ WebkitOverflowScrolling: "touch", scrollbarWidth: "none" }}>
        <nav
          aria-label="6 大功能分類切換"
          className="inline-flex p-1.5 rounded-2xl bg-slate-200/80 border border-slate-300/70 shadow-inner gap-1 max-w-full overflow-x-auto shrink-0"
          style={{ WebkitOverflowScrolling: "touch", scrollbarWidth: "none" }}
        >
          {ADMIN_CATEGORIES.map((cat) => {
            const isSelected = activeTab === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryChange(cat.id)}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                  isSelected
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <span>{cat.emoji}</span>
                <span>{cat.label}</span>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    isSelected
                      ? "bg-blue-50 text-blue-700"
                      : "bg-slate-300/60 text-slate-600"
                  }`}
                >
                  {cat.badge}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* =========================================================================
          分類 1：【找學校】(15 區學校、照片、地圖、歷年錄取、學長姐分享)
      ========================================================================= */}
      {activeTab === "schools" && (
        <section aria-label="找學校資料維護槽" className="space-y-6 animate-fadeIn">
          {/* Sub-feature Pills for Category 1 (Apple 藍白清新體系) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-200/70">
            <button
              type="button"
              onClick={() => setSchoolsSubTab("directory")}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                schoolsSubTab === "directory"
                  ? "bg-[#0071e3] text-white shadow-xs admin-btn-primary"
                  : "bg-white text-[#1d1d1f] border border-slate-300 hover:bg-slate-50"
              }`}
              style={schoolsSubTab === "directory" ? { color: "#ffffff" } : undefined}
            >
              <span>🏫 全國校科查詢 (15 區)</span>
            </button>
            <button
              type="button"
              onClick={() => setSchoolsSubTab("photos")}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                schoolsSubTab === "photos"
                  ? "bg-[#0071e3] text-white shadow-xs admin-btn-primary"
                  : "bg-white text-[#1d1d1f] border border-slate-300 hover:bg-slate-50"
              }`}
              style={schoolsSubTab === "photos" ? { color: "#ffffff" } : undefined}
            >
              <span>📸 校園相片 (15 區·{totalPhotosCount} 張)</span>
            </button>
            <button
              type="button"
              onClick={() => setSchoolsSubTab("map")}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                schoolsSubTab === "map"
                  ? "bg-[#0071e3] text-white shadow-xs admin-btn-primary"
                  : "bg-white text-[#1d1d1f] border border-slate-300 hover:bg-slate-50"
              }`}
              style={schoolsSubTab === "map" ? { color: "#ffffff" } : undefined}
            >
              <span>🗺️ 學校地圖 (15 區·{totalCoordsCount} 筆)</span>
            </button>
            <button
              type="button"
              onClick={() => setSchoolsSubTab("scores")}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                schoolsSubTab === "scores"
                  ? "bg-[#0071e3] text-white shadow-xs admin-btn-primary"
                  : "bg-white text-[#1d1d1f] border border-slate-300 hover:bg-slate-50"
              }`}
              style={schoolsSubTab === "scores" ? { color: "#ffffff" } : undefined}
            >
              <span>📊 歷年錄取 (15 區·{totalAdmissionScoresCount} 筆)</span>
            </button>
            <button
              type="button"
              onClick={() => setSchoolsSubTab("shares")}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                schoolsSubTab === "shares"
                  ? "bg-[#0071e3] text-white shadow-xs admin-btn-primary"
                  : "bg-white text-[#1d1d1f] border border-slate-300 hover:bg-slate-50"
              }`}
              style={schoolsSubTab === "shares" ? { color: "#ffffff" } : undefined}
            >
              <span>💬 學長姐分享 (15 區·{totalSharesCount} 則)</span>
              {reviews.length > 0 && (
                <span className="bg-amber-500 text-white text-[10px] px-1.5 py-0.2 rounded-full font-bold">
                  {reviews.length} 待審
                </span>
              )}
            </button>
          </div>

          {/* Sub-view 1: 15 District Independent CSV Slots */}
          {schoolsSubTab === "directory" && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 tracking-wide uppercase mb-1">
                    <span>找學校</span>
                    <span>·</span>
                    <span>15 就學區獨立維護 (Single Source of Truth)</span>
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 m-0">
                    15 就學區獨立 CSV 插槽
                  </h2>
                  <p className="text-slate-500 text-xs mt-1 mb-0">
                    一區一檔，切換狀態即時寫入 Cloudflare D1。前台找學校與試算立即連動。
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href="/schools"
                    target="_blank"
                    className="px-4 py-2 rounded-full text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition"
                  >
                    前往前台查看 /schools ↗
                  </Link>
                </div>
              </div>

              {/* Status Filter Capsule Row */}
              <div className="flex flex-wrap items-center gap-2 bg-slate-100/90 p-2.5 rounded-2xl border border-slate-200">
                <span className="text-xs font-bold text-[#1d1d1f] ml-1 mr-2">狀態快篩：</span>
                <button
                  type="button"
                  onClick={() => setDistrictStatusFilter("all")}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                    districtStatusFilter === "all"
                      ? "bg-[#0071e3] text-white shadow-2xs admin-btn-primary"
                      : "bg-white text-[#1d1d1f] border border-slate-300 hover:bg-slate-50"
                  }`}
                  style={districtStatusFilter === "all" ? { color: "#ffffff" } : undefined}
                >
                  全部就學區 (15)
                </button>
                <button
                  type="button"
                  onClick={() => setDistrictStatusFilter("available")}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    districtStatusFilter === "available"
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "bg-white text-emerald-800 border border-emerald-300 hover:bg-emerald-50"
                  }`}
                  style={districtStatusFilter === "available" ? { color: "#ffffff" } : undefined}
                >
                  <span className="w-2 h-2 rounded-full bg-current" />
                  <span>已啟用開放 ({availableCount} 區)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDistrictStatusFilter("verifying")}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    districtStatusFilter === "verifying"
                      ? "bg-amber-600 text-white shadow-2xs"
                      : "bg-white text-amber-800 border border-amber-300 hover:bg-amber-50"
                  }`}
                  style={districtStatusFilter === "verifying" ? { color: "#ffffff" } : undefined}
                >
                  <span className="w-2 h-2 rounded-full bg-current" />
                  <span>資料驗證中 ({verifyingCount} 區)</span>
                </button>
              </div>

              {/* Geographic Zones (4 Zones) */}
              <div className="space-y-8">
                {GEOGRAPHIC_ZONES.map((zone) => {
                  const zoneSlots = REGIONAL_SCHOOL_SLOTS.filter((s) => (zone.districtIds as readonly string[]).includes(s.id));
                  const matchingSlots = zoneSlots.filter((slot) => {
                    const currentStatus = regionStatuses[slot.id] || slot.status;
                    if (districtStatusFilter === "available") return currentStatus === "available";
                    if (districtStatusFilter === "verifying") return currentStatus !== "available";
                    return true;
                  });

                  if (matchingSlots.length === 0) return null;

                  return (
                    <div key={zone.id} className="space-y-3">
                      {/* Zone Header with Clear Badge */}
                      <div className="flex items-center justify-between pb-2 border-b-2 border-slate-200">
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-extrabold text-[#1d1d1f] m-0">
                            【{zone.name}】
                          </h3>
                          <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                            {zone.tag}
                          </span>
                        </div>
                        <span className="text-xs font-bold text-slate-700 bg-white border border-slate-300 px-2.5 py-0.5 rounded-full shadow-2xs">
                          {matchingSlots.length} 區
                        </span>
                      </div>

                      {/* District Cards Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {matchingSlots.map((slot) => {
                          const currentStatus = regionStatuses[slot.id] || slot.status;
                          const isAvailable = currentStatus === "available";
                          const isToggling = togglingRegionId === slot.id;

                          return (
                            <article
                              key={slot.id}
                              className={`bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs hover:shadow-xs transition flex flex-col justify-between gap-4 border-l-4 ${
                                isAvailable ? "border-l-emerald-500" : "border-l-amber-500"
                              }`}
                            >
                              <div className="space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                  <h4 className="text-lg font-bold text-[#1d1d1f] m-0 flex items-center gap-2">
                                    <span>{slot.name}</span>
                                  </h4>

                                  {/* D1 Status Toggle Switch - Clear Single Capsule */}
                                  <button
                                    type="button"
                                    disabled={isToggling}
                                    onClick={() => handleToggleRegionStatus(slot.id, currentStatus)}
                                    className={`px-3 py-1 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                                      isAvailable
                                        ? "bg-emerald-100 text-emerald-900 border border-emerald-300 hover:bg-emerald-200"
                                        : "bg-amber-100 text-amber-900 border border-amber-300 hover:bg-amber-200"
                                    }`}
                                    title="點擊即時寫入 Cloudflare D1 切換前台開放狀態"
                                  >
                                    <span
                                      className={`w-2 h-2 rounded-full inline-block ${
                                        isAvailable ? "bg-emerald-600" : "bg-amber-600"
                                      }`}
                                    />
                                    <span>
                                      {isAvailable ? "● 已啟用（點擊切換）" : "● 資料驗證中（點擊切換）"}
                                    </span>
                                  </button>
                                </div>

                                <div className="text-xs space-y-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[#424245] font-semibold">收錄學校</span>
                                    <strong className="text-[#1d1d1f] font-bold">{slot.rowCount} 所</strong>
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <span className="text-[#424245] font-semibold">檔案名稱</span>
                                    <span className="font-mono text-[11px] text-[#1d1d1f] font-medium truncate max-w-[190px]">
                                      {slot.fileName}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                                <a
                                  href={slot.githubEditUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="admin-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-2xs"
                                  style={{ color: "#ffffff" }}
                                >
                                  前往 GitHub 編輯 ↗
                                </a>
                                <Link
                                  href={`/schools?district=${slot.id}`}
                                  target="_blank"
                                  className="text-xs text-slate-600 hover:text-slate-900 font-semibold"
                                >
                                  前台預覽 →
                                </Link>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sub-view 2: School Photos (15 Regional Segments Grouped by 4 Geographic Zones + ImageKit Manager) */}
          {schoolsSubTab === "photos" && (
            <div className="space-y-6">
              {/* Top Summary Card */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#eef2ff] text-[#0071e3] border border-[#0071e3]/15 mb-2">
                      <span>全臺 15 就學區獨立分槽</span>
                      <span>•</span>
                      <span>北中南東離島 4 大分區</span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 m-0">
                      📸 學校實景照片與 CC 授權庫（15 大就學區獨立分割槽）
                    </h3>
                    <p className="text-slate-500 text-xs mt-1 mb-0">
                      全臺 15 就學區各自獨立一檔 <code className="bg-slate-100 px-1 py-0.5 rounded font-mono">school-photos.csv</code>，依北中南東離島 4 大分區管理。下方亦可使用 ImageKit CDN 進行 AI 維基自動抓取或手動上傳。
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={SCHOOL_PHOTOS_SLOT.githubEditUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-2 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
                    >
                      前往 GitHub 編輯總表 ↗
                    </a>
                    <Link
                      href="/schools"
                      target="_blank"
                      className="px-3.5 py-2 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
                    >
                      前往前台找學校 ↗
                    </Link>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center gap-4">
                    <div>已建置照片就學區：<strong>{photosWithDataCount} 區</strong></div>
                    <div>待收錄就學區：<strong>{photosEmptyCount} 區</strong></div>
                    <div>全臺實景封面總數：<strong className="text-[#0071e3]">{totalPhotosCount} 張</strong></div>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    底層槽位相容識別碼：<code>{SCHOOL_PHOTOS_SLOT.id}</code> · 彙整路徑：<code>{SCHOOL_PHOTOS_SLOT.filePath}</code>
                  </div>
                </div>
              </div>

              {/* Photo District Filter Pills */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-600 mr-1">照片狀態快篩：</span>
                <button
                  type="button"
                  onClick={() => setPhotoDistrictFilter("all")}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    photoDistrictFilter === "all"
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                  }`}
                  style={photoDistrictFilter === "all" ? { color: "#ffffff" } : undefined}
                >
                  <span>全部就學區 (15 區)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoDistrictFilter("has_photos")}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    photoDistrictFilter === "has_photos"
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "bg-white text-emerald-800 border border-emerald-300 hover:bg-emerald-50"
                  }`}
                  style={photoDistrictFilter === "has_photos" ? { color: "#ffffff" } : undefined}
                >
                  <span className="w-2 h-2 rounded-full bg-current" />
                  <span>已收錄照片 ({photosWithDataCount} 區)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoDistrictFilter("empty")}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    photoDistrictFilter === "empty"
                      ? "bg-amber-600 text-white shadow-2xs"
                      : "bg-white text-amber-800 border border-amber-300 hover:bg-amber-50"
                  }`}
                  style={photoDistrictFilter === "empty" ? { color: "#ffffff" } : undefined}
                >
                  <span className="w-2 h-2 rounded-full bg-current" />
                  <span>照片待收錄 ({photosEmptyCount} 區)</span>
                </button>
              </div>

              {/* Geographic Zones (4 Zones: North, Central, South, East & Islands) */}
              <div className="space-y-8">
                {GEOGRAPHIC_ZONES.map((zone) => {
                  const zoneSlots = REGIONAL_PHOTO_SLOTS.filter((s) =>
                    (zone.districtIds as readonly string[]).includes(s.id)
                  );
                  const matchingSlots = zoneSlots.filter((slot) => {
                    if (photoDistrictFilter === "has_photos") return slot.rowCount > 0;
                    if (photoDistrictFilter === "empty") return slot.rowCount === 0;
                    return true;
                  });

                  if (matchingSlots.length === 0) return null;

                  return (
                    <div key={zone.id} className="space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b-2 border-slate-200">
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-extrabold text-[#1d1d1f] m-0">
                            【{zone.name}】
                          </h3>
                          <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                            {zone.tag}
                          </span>
                        </div>
                        <span className="text-xs font-bold text-slate-700 bg-white border border-slate-300 px-2.5 py-0.5 rounded-full shadow-2xs">
                          {matchingSlots.length} 區
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {matchingSlots.map((slot) => {
                          const hasData = slot.rowCount > 0;

                          return (
                            <article
                              key={slot.id}
                              className={`bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs hover:shadow-xs transition flex flex-col justify-between gap-4 border-l-4 ${
                                hasData ? "border-l-emerald-500" : "border-l-amber-500"
                              }`}
                            >
                              <div className="space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                  <h4 className="text-lg font-bold text-[#1d1d1f] m-0 flex items-center gap-2">
                                    <span>{slot.name}</span>
                                  </h4>

                                  <span
                                    className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 ${
                                      hasData
                                        ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
                                        : "bg-amber-100 text-amber-900 border border-amber-300"
                                    }`}
                                  >
                                    <span
                                      className={`w-2 h-2 rounded-full inline-block ${
                                        hasData ? "bg-emerald-600" : "bg-amber-600"
                                      }`}
                                    />
                                    <span>
                                      {hasData ? `已收錄 (${slot.rowCount} 張)` : "照片待收錄 (0 張)"}
                                    </span>
                                  </span>
                                </div>

                                <div className="text-xs space-y-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[#424245] font-semibold">封面照片</span>
                                    <strong className={`font-bold ${hasData ? "text-[#0071e3]" : "text-slate-500"}`}>
                                      {slot.rowCount} 張實景照片
                                    </strong>
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate" title={slot.csvPath}>
                                    檔案：<code className="bg-white px-1 py-0.5 rounded border border-slate-200">{slot.fileName}</code>
                                  </div>
                                </div>
                              </div>

                              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <a
                                    href={slot.githubEditUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="admin-btn-primary inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-2xs"
                                    style={{ color: "#ffffff" }}
                                  >
                                    前往 GitHub 編輯相片 CSV ↗
                                  </a>
                                  <a
                                    href={slot.githubRawUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center px-2.5 py-1.5 rounded-full text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
                                  >
                                    檢視 CSV
                                  </a>
                                </div>
                                <Link
                                  href={`/schools?district=${slot.id}`}
                                  target="_blank"
                                  className="text-xs text-slate-600 hover:text-slate-900 font-semibold"
                                >
                                  前台預覽 →
                                </Link>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Integrated ImageKit Manager below regional slots */}
              <div className="pt-4 border-t-2 border-slate-200">
                <div className="mb-4">
                  <h3 className="text-lg font-bold text-slate-900 m-0">
                    ☁️ ImageKit CDN 工作台（全臺 15 就學區通用）
                  </h3>
                  <p className="text-slate-500 text-xs mt-1 mb-0">
                    支援全臺 15 就學區 545 校之維基 CC 自由授權 AI 搜尋、手動直接上傳、剪貼簿貼上與前台即時同步。
                  </p>
                </div>
                <AdminImageKitManager schools={schools} />
              </div>
            </div>
          )}

          {/* Sub-view 3: Map Coordinates Slot (15 Regional Segments Grouped by 4 Geographic Zones) */}
          {schoolsSubTab === "map" && (
            <div className="space-y-6">
              {/* Top Summary Card */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#eef2ff] text-[#0071e3] border border-[#0071e3]/15 mb-2">
                      <span>全臺 15 就學區獨立分槽</span>
                      <span>•</span>
                      <span>北中南東離島 4 大分區</span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 m-0">
                      🗺️ 學校經緯度座標主檔（15 大就學區獨立分割槽）
                    </h3>
                    <p className="text-slate-500 text-xs mt-1 mb-0">
                      TGOS 官方與地政核對經緯度座標檔，絕無人工捏造或漂移假點。全臺 15 就學區各自獨立一檔 <code className="bg-slate-100 px-1 py-0.5 rounded font-mono">school-coordinates.csv</code>，改哪一區就只動該區。
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={MAP_COORDINATES_SLOT.githubEditUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="admin-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-2xs"
                      style={{ color: "#ffffff" }}
                    >
                      前往 GitHub 編輯總座標 CSV ↗
                    </a>
                    <Link
                      href={MAP_COORDINATES_SLOT.featureHref}
                      target="_blank"
                      className="px-3.5 py-2 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
                    >
                      前往前台地圖 ↗
                    </Link>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center gap-4">
                    <div>全臺涵蓋就學區：<strong>15 區 (100% 覆蓋)</strong></div>
                    <div>已校核總座標數：<strong className="text-[#0071e3]">{totalCoordsCount} 筆</strong></div>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    底層槽位相容識別碼：<code>{MAP_COORDINATES_SLOT.id}</code> · 彙整路徑：<code>{MAP_COORDINATES_SLOT.filePath}</code>
                  </div>
                </div>
              </div>

              {/* Geographic Zones (4 Zones: North, Central, South, East & Islands) */}
              <div className="space-y-8">
                {GEOGRAPHIC_ZONES.map((zone) => {
                  const zoneSlots = REGIONAL_COORDINATE_SLOTS.filter((s) =>
                    (zone.districtIds as readonly string[]).includes(s.id)
                  );

                  return (
                    <div key={zone.id} className="space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b-2 border-slate-200">
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-extrabold text-[#1d1d1f] m-0">
                            【{zone.name}】
                          </h3>
                          <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                            {zone.tag}
                          </span>
                        </div>
                        <span className="text-xs font-bold text-slate-700 bg-white border border-slate-300 px-2.5 py-0.5 rounded-full shadow-2xs">
                          {zoneSlots.length} 區
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {zoneSlots.map((slot) => {
                          return (
                            <article
                              key={slot.id}
                              className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs hover:shadow-xs transition flex flex-col justify-between gap-4 border-l-4 border-l-emerald-500"
                            >
                              <div className="space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                  <h4 className="text-lg font-bold text-[#1d1d1f] m-0 flex items-center gap-2">
                                    <span>{slot.name}</span>
                                  </h4>

                                  <span className="px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 bg-emerald-100 text-emerald-900 border border-emerald-300">
                                    <span className="w-2 h-2 rounded-full inline-block bg-emerald-600" />
                                    <span>已校核 ({slot.rowCount} 校)</span>
                                  </span>
                                </div>

                                <div className="text-xs space-y-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[#424245] font-semibold">校園經緯度</span>
                                    <strong className="font-bold text-[#0071e3]">
                                      {slot.rowCount} 筆 TGOS 座標
                                    </strong>
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate" title={slot.csvPath}>
                                    檔案：<code className="bg-white px-1 py-0.5 rounded border border-slate-200">{slot.fileName}</code>
                                  </div>
                                </div>
                              </div>

                              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <a
                                    href={slot.githubEditUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="admin-btn-primary inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-2xs"
                                    style={{ color: "#ffffff" }}
                                  >
                                    前往 GitHub 編輯座標 ↗
                                  </a>
                                  <a
                                    href={slot.githubRawUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center px-2.5 py-1.5 rounded-full text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
                                  >
                                    檢視 CSV
                                  </a>
                                </div>
                                <Link
                                  href={`/schools/map?district=${slot.id}`}
                                  target="_blank"
                                  className="text-xs text-slate-600 hover:text-slate-900 font-semibold"
                                >
                                  前台地圖預覽 →
                                </Link>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sub-view 4: Admission Scores Slot (15 Regional Segments Grouped by 4 Geographic Zones) */}
          {schoolsSubTab === "scores" && (
            <div className="space-y-6">
              {/* Top Summary Card */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#eef2ff] text-[#0071e3] border border-[#0071e3]/15 mb-2">
                      <span>全臺 15 就學區獨立分槽</span>
                      <span>•</span>
                      <span>北中南東離島 4 大分區</span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 m-0">
                      📊 歷年錄取分數與會考落點庫（15 大就學區獨立分割槽）
                    </h3>
                    <p className="text-slate-500 text-xs mt-1 mb-0">
                      完全比照【找學校】架構，全臺 15 就學區各自獨立一檔 <code className="bg-slate-100 px-1 py-0.5 rounded font-mono">admission-history.csv</code>，依北中南東離島 4 大分區管理，改哪一區就只動該區。
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href="/schools/history"
                      target="_blank"
                      className="px-3.5 py-2 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
                    >
                      前往前台歷年錄取 ↗
                    </Link>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center gap-4">
                    <div>已建置門檻就學區：<strong>{admissionWithDataCount} 區</strong></div>
                    <div>待擴建就學區：<strong>{admissionEmptyCount} 區</strong></div>
                    <div>全臺總門檻筆數：<strong className="text-[#0071e3]">{totalAdmissionScoresCount} 筆</strong></div>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    底層槽位相容識別碼：<code>{ADMISSION_SCORES_SLOT.id}</code> · 彙整路徑：<code>{ADMISSION_SCORES_SLOT.filePath}</code>
                  </div>
                </div>
              </div>

              {/* District Status Filter Pills */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-600 mr-1">門檻狀態快篩：</span>
                <button
                  type="button"
                  onClick={() => setAdmissionDistrictFilter("all")}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    admissionDistrictFilter === "all"
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                  }`}
                  style={admissionDistrictFilter === "all" ? { color: "#ffffff" } : undefined}
                >
                  <span>全部就學區 (15 區)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdmissionDistrictFilter("has_data")}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    admissionDistrictFilter === "has_data"
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "bg-white text-emerald-800 border border-emerald-300 hover:bg-emerald-50"
                  }`}
                  style={admissionDistrictFilter === "has_data" ? { color: "#ffffff" } : undefined}
                >
                  <span className="w-2 h-2 rounded-full bg-current" />
                  <span>已收錄門檻 ({admissionWithDataCount} 區)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAdmissionDistrictFilter("empty")}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    admissionDistrictFilter === "empty"
                      ? "bg-amber-600 text-white shadow-2xs"
                      : "bg-white text-amber-800 border border-amber-300 hover:bg-amber-50"
                  }`}
                  style={admissionDistrictFilter === "empty" ? { color: "#ffffff" } : undefined}
                >
                  <span className="w-2 h-2 rounded-full bg-current" />
                  <span>資料擴建中 ({admissionEmptyCount} 區)</span>
                </button>
              </div>

              {/* Geographic Zones (4 Zones: North, Central, South, East & Islands) */}
              <div className="space-y-8">
                {GEOGRAPHIC_ZONES.map((zone) => {
                  const zoneSlots = REGIONAL_ADMISSION_SLOTS.filter((s) =>
                    (zone.districtIds as readonly string[]).includes(s.id)
                  );
                  const matchingSlots = zoneSlots.filter((slot) => {
                    if (admissionDistrictFilter === "has_data") return slot.rowCount > 0;
                    if (admissionDistrictFilter === "empty") return slot.rowCount === 0;
                    return true;
                  });

                  if (matchingSlots.length === 0) return null;

                  return (
                    <div key={zone.id} className="space-y-3">
                      {/* Zone Header with Clear Badge */}
                      <div className="flex items-center justify-between pb-2 border-b-2 border-slate-200">
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-extrabold text-[#1d1d1f] m-0">
                            【{zone.name}】
                          </h3>
                          <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                            {zone.tag}
                          </span>
                        </div>
                        <span className="text-xs font-bold text-slate-700 bg-white border border-slate-300 px-2.5 py-0.5 rounded-full shadow-2xs">
                          {matchingSlots.length} 區
                        </span>
                      </div>

                      {/* District Cards Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {matchingSlots.map((slot) => {
                          const hasData = slot.rowCount > 0;

                          return (
                            <article
                              key={slot.id}
                              className={`bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs hover:shadow-xs transition flex flex-col justify-between gap-4 border-l-4 ${
                                hasData ? "border-l-emerald-500" : "border-l-amber-500"
                              }`}
                            >
                              <div className="space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                  <h4 className="text-lg font-bold text-[#1d1d1f] m-0 flex items-center gap-2">
                                    <span>{slot.name}</span>
                                  </h4>

                                  {/* Status Capsule */}
                                  <span
                                    className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 ${
                                      hasData
                                        ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
                                        : "bg-amber-100 text-amber-900 border border-amber-300"
                                    }`}
                                  >
                                    <span
                                      className={`w-2 h-2 rounded-full inline-block ${
                                        hasData ? "bg-emerald-600" : "bg-amber-600"
                                      }`}
                                    />
                                    <span>
                                      {hasData ? `已收錄 (${slot.rowCount} 筆)` : "資料擴建中 (0 筆)"}
                                    </span>
                                  </span>
                                </div>

                                <div className="text-xs space-y-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[#424245] font-semibold">門檻紀錄</span>
                                    <strong className={`font-bold ${hasData ? "text-[#0071e3]" : "text-slate-500"}`}>
                                      {slot.rowCount} 筆
                                    </strong>
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <span className="text-[#424245] font-semibold">檔案名稱</span>
                                    <span className="font-mono text-[11px] text-[#1d1d1f] font-medium truncate max-w-[190px]">
                                      {slot.fileName}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <span className="text-[#424245] font-semibold">分槽路徑</span>
                                    <span className="font-mono text-[10px] text-slate-500 truncate max-w-[190px]" title={slot.csvPath}>
                                      {slot.csvPath}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <a
                                    href={slot.githubEditUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="admin-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-2xs"
                                    style={{ color: "#ffffff" }}
                                  >
                                    GitHub 編輯 ↗
                                  </a>
                                  <a
                                    href={slot.githubRawUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center px-2.5 py-1.5 rounded-full text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
                                  >
                                    檢視 CSV
                                  </a>
                                </div>
                                <Link
                                  href={`/schools/history?district=${slot.id}`}
                                  target="_blank"
                                  className="text-xs text-slate-600 hover:text-slate-900 font-semibold"
                                >
                                  前台預覽 →
                                </Link>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sub-view 5: Senior Shares Slot (15 Regional Segments Grouped by 4 Geographic Zones + Moderation Queue) */}
          {schoolsSubTab === "shares" && (
            <div className="space-y-6">
              {/* Top Summary Card */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#eef2ff] text-[#0071e3] border border-[#0071e3]/15 mb-2">
                      <span>全臺 15 就學區獨立分槽</span>
                      <span>•</span>
                      <span>北中南東離島 4 大分區</span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 m-0">
                      💬 學長姐經驗分享正式資料庫（15 大就學區獨立分割槽）
                    </h3>
                    <p className="text-slate-500 text-xs mt-1 mb-0">
                      全臺 15 就學區各自獨立一檔 <code className="bg-slate-100 px-1 py-0.5 rounded font-mono">senior-shares.csv</code>，經後台審核核准後自動加入對應就學區檔案並公開至前台。
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={SENIOR_SHARES_SLOT.githubEditUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="admin-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-2xs"
                      style={{ color: "#ffffff" }}
                    >
                      前往 GitHub 編輯總表 ↗
                    </a>
                    <Link
                      href="/schools/alumni"
                      target="_blank"
                      className="px-3.5 py-2 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
                    >
                      前往前台學長姐分享 ↗
                    </Link>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center gap-4">
                    <div>已建置分享就學區：<strong>{sharesWithDataCount} 區</strong></div>
                    <div>待收錄就學區：<strong>{sharesEmptyCount} 區</strong></div>
                    <div>全臺真實經驗分享：<strong className="text-[#0071e3]">{totalSharesCount} 則</strong></div>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    底層槽位相容識別碼：<code>{SENIOR_SHARES_SLOT.id}</code> · 彙整路徑：<code>{SENIOR_SHARES_SLOT.filePath}</code>
                  </div>
                </div>
              </div>

              {/* Share District Filter Pills */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-600 mr-1">分享狀態快篩：</span>
                <button
                  type="button"
                  onClick={() => setShareDistrictFilter("all")}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    shareDistrictFilter === "all"
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                  }`}
                  style={shareDistrictFilter === "all" ? { color: "#ffffff" } : undefined}
                >
                  <span>全部就學區 (15 區)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShareDistrictFilter("has_shares")}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    shareDistrictFilter === "has_shares"
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "bg-white text-emerald-800 border border-emerald-300 hover:bg-emerald-50"
                  }`}
                  style={shareDistrictFilter === "has_shares" ? { color: "#ffffff" } : undefined}
                >
                  <span className="w-2 h-2 rounded-full bg-current" />
                  <span>已有分享 ({sharesWithDataCount} 區)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShareDistrictFilter("empty")}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    shareDistrictFilter === "empty"
                      ? "bg-amber-600 text-white shadow-2xs"
                      : "bg-white text-amber-800 border border-amber-300 hover:bg-amber-50"
                  }`}
                  style={shareDistrictFilter === "empty" ? { color: "#ffffff" } : undefined}
                >
                  <span className="w-2 h-2 rounded-full bg-current" />
                  <span>資料擴建中 ({sharesEmptyCount} 區)</span>
                </button>
              </div>

              {/* Geographic Zones (4 Zones: North, Central, South, East & Islands) */}
              <div className="space-y-8">
                {GEOGRAPHIC_ZONES.map((zone) => {
                  const zoneSlots = REGIONAL_SHARE_SLOTS.filter((s) =>
                    (zone.districtIds as readonly string[]).includes(s.id)
                  );
                  const matchingSlots = zoneSlots.filter((slot) => {
                    if (shareDistrictFilter === "has_shares") return slot.rowCount > 0;
                    if (shareDistrictFilter === "empty") return slot.rowCount === 0;
                    return true;
                  });

                  if (matchingSlots.length === 0) return null;

                  return (
                    <div key={zone.id} className="space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b-2 border-slate-200">
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-extrabold text-[#1d1d1f] m-0">
                            【{zone.name}】
                          </h3>
                          <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                            {zone.tag}
                          </span>
                        </div>
                        <span className="text-xs font-bold text-slate-700 bg-white border border-slate-300 px-2.5 py-0.5 rounded-full shadow-2xs">
                          {matchingSlots.length} 區
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {matchingSlots.map((slot) => {
                          const hasData = slot.rowCount > 0;

                          return (
                            <article
                              key={slot.id}
                              className={`bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs hover:shadow-xs transition flex flex-col justify-between gap-4 border-l-4 ${
                                hasData ? "border-l-emerald-500" : "border-l-amber-500"
                              }`}
                            >
                              <div className="space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                  <h4 className="text-lg font-bold text-[#1d1d1f] m-0 flex items-center gap-2">
                                    <span>{slot.name}</span>
                                  </h4>

                                  <span
                                    className={`px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5 ${
                                      hasData
                                        ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
                                        : "bg-amber-100 text-amber-900 border border-amber-300"
                                    }`}
                                  >
                                    <span
                                      className={`w-2 h-2 rounded-full inline-block ${
                                        hasData ? "bg-emerald-600" : "bg-amber-600"
                                      }`}
                                    />
                                    <span>
                                      {hasData ? `已收錄 (${slot.rowCount} 則)` : "分享擴建中 (0 則)"}
                                    </span>
                                  </span>
                                </div>

                                <div className="text-xs space-y-1.5 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[#424245] font-semibold">真實分享</span>
                                    <strong className={`font-bold ${hasData ? "text-[#0071e3]" : "text-slate-500"}`}>
                                      {slot.rowCount} 則學長姐經驗
                                    </strong>
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate" title={slot.csvPath}>
                                    檔案：<code className="bg-white px-1 py-0.5 rounded border border-slate-200">{slot.fileName}</code>
                                  </div>
                                </div>
                              </div>

                              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <a
                                    href={slot.githubEditUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="admin-btn-primary inline-flex items-center px-3 py-1.5 rounded-full text-xs font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-2xs"
                                    style={{ color: "#ffffff" }}
                                  >
                                    前往 GitHub 編輯分享 CSV ↗
                                  </a>
                                  <a
                                    href={slot.githubRawUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center px-2.5 py-1.5 rounded-full text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
                                  >
                                    檢視 CSV
                                  </a>
                                </div>
                                <Link
                                  href={`/schools/alumni?district=${slot.id}`}
                                  target="_blank"
                                  className="text-xs text-slate-600 hover:text-slate-900 font-semibold"
                                >
                                  前台預覽 →
                                </Link>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* D1 Pending Moderation Queue */}
              <div className="pt-4 border-t-2 border-slate-200">
                <AdminModerationQueue initialReviews={reviews} />
              </div>
            </div>
          )}
        </section>
      )}

      {/* =========================================================================
          分類 2：【模擬考】(對答案 CSV、標準答案速查)
      ========================================================================= */}
      {activeTab === "mock" && (
        <section aria-label="模擬考對答案維護槽" className="space-y-6 animate-fadeIn">
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-600 tracking-wide uppercase mb-1">
                  <span>分類 2 · 模擬考</span>
                  <span>·</span>
                  <span>真實 CSV 雙向綁定</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 m-0">
                  📝 {MOCK_EXAM_ANSWERS_SLOT.name}
                </h2>
                <p className="text-slate-500 text-xs mt-1 mb-0">
                  {MOCK_EXAM_ANSWERS_SLOT.description}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={MOCK_EXAM_ANSWERS_SLOT.githubEditUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="admin-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-xs"
                  style={{ color: "#ffffff" }}
                >
                  前往 GitHub 編輯答案 CSV ↗
                </a>
                <Link
                  href="/scores/mock"
                  target="_blank"
                  className="px-3.5 py-2.5 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
                >
                  前台對答案頁面 ↗
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">CSV 檔案路徑</span>
                <code className="font-mono text-slate-800 font-bold">{MOCK_EXAM_ANSWERS_SLOT.filePath}</code>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">收錄答案總題數</span>
                <strong className="text-slate-800 text-sm">{mockAnswersData.length} 題</strong>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">連動前台頁面</span>
                <span className="text-blue-700 font-bold">/scores/mock</span>
              </div>
            </div>

            {/* Preview of Mock Exam Answers */}
            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-2">
                現有預設答案預覽（前 10 題抽樣）
              </h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="p-2.5">模考名稱</th>
                      <th className="p-2.5">科目</th>
                      <th className="p-2.5">題號</th>
                      <th className="p-2.5">標準答案</th>
                      <th className="p-2.5">配分備註</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {mockAnswersData.slice(0, 10).map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="p-2.5 font-medium">{row.examName}</td>
                        <td className="p-2.5 text-blue-700 font-bold">{row.subject}</td>
                        <td className="p-2.5 font-mono">第 {row.questionNumber} 題</td>
                        <td className="p-2.5 font-mono font-bold text-emerald-700">{row.answer}</td>
                        <td className="p-2.5 text-slate-500">{row.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* =========================================================================
          分類 3：【日程】(升學總覽、重要時程與待辦事項 CSV)
      ========================================================================= */}
      {activeTab === "schedules" && (
        <section aria-label="升學日程維護槽" className="space-y-6 animate-fadeIn">
          {/* Slot 1: Schedules CSV */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 tracking-wide uppercase mb-1">
                  <span>分類 3 · 日程</span>
                  <span>·</span>
                  <span>真實 CSV 雙向綁定</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 m-0">
                  📅 {SCHEDULES_SLOT.name}
                </h2>
                <p className="text-slate-500 text-xs mt-1 mb-0">
                  {SCHEDULES_SLOT.description}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={SCHEDULES_SLOT.githubEditUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="admin-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-xs"
                  style={{ color: "#ffffff" }}
                >
                  前往 GitHub 編輯時程 CSV ↗
                </a>
                <Link
                  href="/schedule"
                  target="_blank"
                  className="px-3.5 py-2.5 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
                >
                  前台日程首頁 ↗
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">時程 CSV 檔案</span>
                <code className="font-mono text-slate-800 font-bold">{SCHEDULES_SLOT.filePath}</code>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">已登錄事件筆數</span>
                <strong className="text-slate-800 text-sm">{schedulesData.length} 筆重要時程</strong>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">連動前台頁面</span>
                <span className="text-blue-700 font-bold">/schedule, /schedule/timeline, /schedule/now</span>
              </div>
            </div>

            {/* Preview of schedules */}
            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-2">
                重要時程預覽（全國與各區重要事件）
              </h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="p-2.5">階段</th>
                      <th className="p-2.5">事件名稱</th>
                      <th className="p-2.5">日期</th>
                      <th className="p-2.5">就學區</th>
                      <th className="p-2.5">狀態</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {schedulesData.slice(0, 8).map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="p-2.5 font-bold text-blue-700">{row.stage}</td>
                        <td className="p-2.5 font-medium">{row.title}</td>
                        <td className="p-2.5 font-mono text-slate-700">{row.startDate}</td>
                        <td className="p-2.5">{row.district === "all" ? "全國" : row.district}</td>
                        <td className="p-2.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            row.status === "confirmed" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                          }`}>
                            {row.status === "confirmed" ? "已公告" : "上年度參考"}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Slot 2: Schedule Tasks CSV */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900 m-0">
                  📋 {SCHEDULE_TASKS_SLOT.name}
                </h3>
                <p className="text-slate-500 text-xs mt-1 mb-0">
                  {SCHEDULE_TASKS_SLOT.description}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={SCHEDULE_TASKS_SLOT.githubEditUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="admin-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-2xs"
                  style={{ color: "#ffffff" }}
                >
                  前往 GitHub 編輯待辦 CSV ↗
                </a>
                <Link
                  href="/schedule/tasks"
                  target="_blank"
                  className="px-3.5 py-2 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
                >
                  前台待辦頁面 ↗
                </Link>
              </div>
            </div>
            <div className="text-xs text-slate-600">
              CSV 檔案：<code className="bg-slate-100 px-1 py-0.5 rounded font-mono">{SCHEDULE_TASKS_SLOT.filePath}</code> · 收錄 <strong>{scheduleTasksData.length} 項預設待辦</strong>
            </div>
          </div>
        </section>
      )}

      {/* =========================================================================
          分類 4：【升學指南】(指南專欄文章與升學百科詞條 CSV)
      ========================================================================= */}
      {activeTab === "guide" && (
        <section aria-label="升學指南維護槽" className="space-y-6 animate-fadeIn">
          {/* Slot 1: Guide Articles CSV */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 tracking-wide uppercase mb-1">
                  <span>分類 4 · 升學指南</span>
                  <span>·</span>
                  <span>長文段落全面改讀 CSV</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 m-0">
                  📖 {GUIDE_ARTICLES_SLOT.name}
                </h2>
                <p className="text-slate-500 text-xs mt-1 mb-0">
                  {GUIDE_ARTICLES_SLOT.description}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={GUIDE_ARTICLES_SLOT.githubEditUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="admin-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-xs"
                  style={{ color: "#ffffff" }}
                >
                  前往 GitHub 編輯文章 CSV ↗
                </a>
                <Link
                  href="/knowledge"
                  target="_blank"
                  className="px-3.5 py-2.5 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
                >
                  前台指南頁面 ↗
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">文章 CSV 路徑</span>
                <code className="font-mono text-slate-800 font-bold">{GUIDE_ARTICLES_SLOT.filePath}</code>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">收錄專欄文章</span>
                <strong className="text-slate-800 text-sm">{guideArticlesData.length} 篇長文</strong>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">連動前台頁面</span>
                <span className="text-blue-700 font-bold">/knowledge, /knowledge/[topic], /knowledge/updates</span>
              </div>
            </div>

            {/* Preview of Articles */}
            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-2">已收錄指南文章清單</h3>
              <div className="grid gap-2">
                {guideArticlesData.map((art) => (
                  <div key={art.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="font-bold text-slate-900 block">{art.title}</span>
                      <span className="text-slate-500 text-[11px] truncate block max-w-md">{art.summary}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-semibold shrink-0">
                      {art.category}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Slot 2: Guide Glossary CSV */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900 m-0">
                  📚 {GUIDE_GLOSSARY_SLOT.name}
                </h3>
                <p className="text-slate-500 text-xs mt-1 mb-0">
                  {GUIDE_GLOSSARY_SLOT.description}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={GUIDE_GLOSSARY_SLOT.githubEditUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="admin-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-2xs"
                  style={{ color: "#ffffff" }}
                >
                  前往 GitHub 編輯百科 CSV ↗
                </a>
                <Link
                  href="/knowledge/glossary"
                  target="_blank"
                  className="px-3.5 py-2 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
                >
                  前台升學百科 ↗
                </Link>
              </div>
            </div>
            <div className="text-xs text-slate-600">
              CSV 檔案：<code className="bg-slate-100 px-1 py-0.5 rounded font-mono">{GUIDE_GLOSSARY_SLOT.filePath}</code> · 收錄 <strong>{guideGlossaryData.length} 條專有名詞、迷思與特殊資格</strong>
            </div>
          </div>
        </section>
      )}

      {/* =========================================================================
          分類 5：【官方資訊】(官方公告與 15 區簡章 CSV)
      ========================================================================= */}
      {activeTab === "official" && (
        <section aria-label="官方資訊維護槽" className="space-y-6 animate-fadeIn">
          {/* Slot 1: Official News CSV */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 tracking-wide uppercase mb-1">
                  <span>分類 5 · 官方資訊</span>
                  <span>·</span>
                  <span>真實 CSV 雙向綁定</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 m-0">
                  🏛️ {OFFICIAL_NEWS_SLOT.name}
                </h2>
                <p className="text-slate-500 text-xs mt-1 mb-0">
                  {OFFICIAL_NEWS_SLOT.description}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={OFFICIAL_NEWS_SLOT.githubEditUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="admin-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-xs"
                  style={{ color: "#ffffff" }}
                >
                  前往 GitHub 編輯公告 CSV ↗
                </a>
                <Link
                  href="/news"
                  target="_blank"
                  className="px-3.5 py-2.5 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
                >
                  前台官方公告頁 ↗
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">公告 CSV 路徑</span>
                <code className="font-mono text-slate-800 font-bold">{OFFICIAL_NEWS_SLOT.filePath}</code>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">收錄公告篇數</span>
                <strong className="text-slate-800 text-sm">{officialNewsData.length} 則已驗證公告</strong>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">連動前台頁面</span>
                <span className="text-blue-700 font-bold">/news</span>
              </div>
            </div>

            {/* Preview of Official News */}
            <div>
              <h3 className="text-sm font-bold text-slate-800 mb-2">已收錄官方公告預覽</h3>
              <div className="grid gap-2">
                {officialNewsData.map((news) => (
                  <div key={news.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="font-bold text-slate-900 block">{news.title}</span>
                      <span className="text-slate-500 text-[11px] truncate block max-w-md">{news.summary}</span>
                    </div>
                    <span className="text-slate-500 text-[11px] shrink-0 font-mono">
                      {news.publishDate}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Slot 2: Admission Guides CSV */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900 m-0">
                  📑 {ADMISSION_GUIDES_SLOT.name}
                </h3>
                <p className="text-slate-500 text-xs mt-1 mb-0">
                  {ADMISSION_GUIDES_SLOT.description}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={ADMISSION_GUIDES_SLOT.githubEditUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="admin-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-2xs"
                  style={{ color: "#ffffff" }}
                >
                  前往 GitHub 編輯簡章 CSV ↗
                </a>
                <Link
                  href="/admission-guides"
                  target="_blank"
                  className="px-3.5 py-2 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
                >
                  前台簡章專區 ↗
                </Link>
              </div>
            </div>
            <div className="text-xs text-slate-600">
              CSV 檔案：<code className="bg-slate-100 px-1 py-0.5 rounded font-mono">{ADMISSION_GUIDES_SLOT.filePath}</code> · 收錄 <strong>{admissionGuidesData.length} 區免試入學官方簡章與網站</strong>
            </div>
          </div>
        </section>
      )}

      {/* =========================================================================
          分類 6：【資料與信任】(資料來源與更新紀錄 CSV、使用者錯誤回報)
      ========================================================================= */}
      {activeTab === "trust" && (
        <section aria-label="資料與信任維護槽" className="space-y-6 animate-fadeIn">
          {/* Slot 1: Trust Sources CSV */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-600 tracking-wide uppercase mb-1">
                  <span>分類 6 · 資料與信任</span>
                  <span>·</span>
                  <span>真實 CSV 雙向綁定</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 m-0">
                  🛡️ {TRUST_SOURCES_SLOT.name}
                </h2>
                <p className="text-slate-500 text-xs mt-1 mb-0">
                  {TRUST_SOURCES_SLOT.description}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={TRUST_SOURCES_SLOT.githubEditUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="admin-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-xs"
                  style={{ color: "#ffffff" }}
                >
                  前往 GitHub 編輯信任來源 CSV ↗
                </a>
                <Link
                  href="/trust/sources"
                  target="_blank"
                  className="px-3.5 py-2.5 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
                >
                  前台資料來源清冊 ↗
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">信任清冊 CSV 路徑</span>
                <code className="font-mono text-slate-800 font-bold">{TRUST_SOURCES_SLOT.filePath}</code>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">收錄來源與紀錄</span>
                <strong className="text-slate-800 text-sm">{trustSourcesData.length} 筆校核資料</strong>
              </div>
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-500 block">連動前台頁面</span>
                <span className="text-blue-700 font-bold">/trust/sources, /trust/updates</span>
              </div>
            </div>
          </div>

          {/* Slot 2: User Data Error Reports from D1 */}
          <div id="data-reports-section" className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-4 scroll-mt-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-lg font-bold text-slate-900 m-0">
                  🚨 使用者錯誤回報審核 (Cloudflare D1)
                </h3>
                <p className="text-slate-500 text-xs mt-1 mb-0">
                  來自前台使用者提交的資料與規則勘誤回報。
                </p>
              </div>
              <Link
                href="/admin/data/reports"
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
              >
                前往完整審核專頁 ↗
              </Link>
            </div>

            {pendingReports.length > 0 ? (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden text-xs">
                {pendingReports.slice(0, 5).map((report) => (
                  <div key={report.id} className="p-3.5 hover:bg-slate-50/50 flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800">{report.category}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-500">{report.academic_year || "全年度"}</span>
                        <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                          待確認
                        </span>
                      </div>
                      <div className="text-slate-700">
                        <span className="text-slate-500">建議修正：</span>
                        <strong className="text-blue-700">{report.suggested_value}</strong>
                      </div>
                      {report.note && (
                        <p className="text-slate-500 text-[11px] mt-0.5">{report.note}</p>
                      )}
                    </div>
                    <span className="text-slate-400 font-mono text-[11px] shrink-0">
                      {report.created_at.slice(0, 10)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                目前沒有待審核的使用者勘誤回報。
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
