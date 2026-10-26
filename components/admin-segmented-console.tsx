"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { SchoolReview } from "@/db/school-review-store";
import type { DataReport } from "@/db/data-report-store";
import {
  REGIONAL_SCHOOL_SLOTS,
  MAP_COORDINATES_SLOT,
  ADMISSION_SCORES_SLOT,
  SENIOR_SHARES_SLOT,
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

  const totalRegionalSchools = REGIONAL_SCHOOL_SLOTS.reduce(
    (sum, slot) => sum + slot.rowCount,
    0
  );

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
          {/* AI Assistant Switch (D1 Persistent) */}
          <div className="flex items-center gap-2 bg-slate-100/90 px-3.5 py-1.5 rounded-full border border-slate-200 shadow-2xs">
            <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
              <span>🤖</span>
              <span>AI 小助手</span>
            </span>
            <button
              type="button"
              disabled={togglingAi}
              onClick={handleToggleAiAssistant}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none cursor-pointer ${
                aiEnabled ? "bg-[#0071e3]" : "bg-slate-300"
              }`}
              title={aiEnabled ? "點擊將全站右下角 AI 小助手隱藏" : "點擊將全站右下角 AI 小助手開啟顯示"}
              aria-label="切換 AI 小助手顯示狀態"
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition duration-200 ease-in-out shadow-xs ${
                  aiEnabled ? "translate-x-6" : "translate-x-1"
                }`}
              />
            </button>
            <span
              className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                aiEnabled ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"
              }`}
            >
              {aiEnabled ? "🟢 開啟" : "⚪ 隱藏"}
            </span>
          </div>

          <Link
            href="/admin/data/reports"
            className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition shadow-2xs flex items-center gap-1.5"
          >
            <span>使用者勘誤回報</span>
            {dataReportsCount > 0 ? (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                {dataReportsCount}
              </span>
            ) : null}
          </Link>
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
          {/* Sub-feature Pills for Category 1 */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-slate-200/70">
            <button
              type="button"
              onClick={() => setSchoolsSubTab("directory")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                schoolsSubTab === "directory"
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              ① 全國校科查詢 (15 區)
            </button>
            <button
              type="button"
              onClick={() => setSchoolsSubTab("photos")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                schoolsSubTab === "photos"
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              ② 校園相片 (ImageKit 全臺 15 區)
            </button>
            <button
              type="button"
              onClick={() => setSchoolsSubTab("map")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                schoolsSubTab === "map"
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              ③ 學校地圖 ({MAP_COORDINATES_SLOT.rowCount} 筆座標)
            </button>
            <button
              type="button"
              onClick={() => setSchoolsSubTab("scores")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                schoolsSubTab === "scores"
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              ④ 歷年錄取 ({ADMISSION_SCORES_SLOT.rowCount} 筆標準)
            </button>
            <button
              type="button"
              onClick={() => setSchoolsSubTab("shares")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                schoolsSubTab === "shares"
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              <span>⑤ 學長姐分享</span>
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

              {/* 15 District Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {REGIONAL_SCHOOL_SLOTS.map((slot) => {
                  const currentStatus = regionStatuses[slot.id] || slot.status;
                  const isAvailable = currentStatus === "available";
                  const isToggling = togglingRegionId === slot.id;

                  return (
                    <article
                      key={slot.id}
                      className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs hover:shadow-xs transition flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-bold text-slate-900 m-0 flex items-center gap-2">
                            <span>{slot.name}</span>
                            <span className="text-xs font-mono font-medium text-slate-500">
                              #{slot.id}
                            </span>
                          </h3>

                          {/* D1 Status Toggle Switch */}
                          <button
                            type="button"
                            disabled={isToggling}
                            onClick={() => handleToggleRegionStatus(slot.id, currentStatus)}
                            className={`px-2.5 py-1 rounded-full text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                              isAvailable
                                ? "bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100"
                                : "bg-amber-50 text-amber-800 border border-amber-300 hover:bg-amber-100"
                            }`}
                            title="點擊即時寫入 Cloudflare D1 切換前台開放狀態"
                          >
                            <span className="inline-block w-2 h-2 rounded-full bg-current" />
                            <span>{isAvailable ? "🟢 已啟用" : "🟠 資料驗證中"}</span>
                          </button>
                        </div>

                        <div className="text-xs text-slate-500 space-y-1">
                          <div className="flex items-center justify-between">
                            <span>收錄學校</span>
                            <strong className="text-slate-800">{slot.rowCount} 所</strong>
                          </div>
                          <div className="flex items-center justify-between">
                            <span>檔案路徑</span>
                            <span className="font-mono text-[11px] text-slate-600 truncate max-w-[180px]">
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
                          className="px-3.5 py-1.5 rounded-full text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-2xs"
                        >
                          前往 GitHub 編輯 ↗
                        </a>
                        <Link
                          href={`/schools?district=${slot.id}`}
                          target="_blank"
                          className="text-xs text-slate-500 hover:text-slate-800 font-semibold"
                        >
                          前台預覽 →
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sub-view 2: ImageKit CDN Manager (All 15 districts, no slice) */}
          {schoolsSubTab === "photos" && (
            <AdminImageKitManager schools={schools} />
          )}

          {/* Sub-view 3: Map Coordinates Slot */}
          {schoolsSubTab === "map" && (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 m-0">
                    🗺️ {MAP_COORDINATES_SLOT.name}
                  </h3>
                  <p className="text-slate-500 text-xs mt-1 mb-0">
                    {MAP_COORDINATES_SLOT.description}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={MAP_COORDINATES_SLOT.githubEditUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-full text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] transition"
                  >
                    前往 GitHub 編輯座標 CSV ↗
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
              <div className="text-xs text-slate-600 space-y-1">
                <div>檔案路徑：<code className="bg-slate-100 px-1 py-0.5 rounded font-mono">{MAP_COORDINATES_SLOT.filePath}</code></div>
                <div>已校核座標：<strong>{MAP_COORDINATES_SLOT.rowCount} 筆</strong></div>
              </div>
            </div>
          )}

          {/* Sub-view 4: Admission Scores Slot */}
          {schoolsSubTab === "scores" && (
            <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-lg font-bold text-slate-900 m-0">
                    📊 {ADMISSION_SCORES_SLOT.name}
                  </h3>
                  <p className="text-slate-500 text-xs mt-1 mb-0">
                    {ADMISSION_SCORES_SLOT.description}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={ADMISSION_SCORES_SLOT.githubEditUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-full text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] transition"
                  >
                    前往 GitHub 編輯錄取分數 CSV ↗
                  </a>
                  <Link
                    href="/schools/history"
                    target="_blank"
                    className="px-3.5 py-2 rounded-full text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
                  >
                    前往前台歷年錄取 ↗
                  </Link>
                </div>
              </div>
              <div className="text-xs text-slate-600 space-y-1">
                <div>檔案路徑：<code className="bg-slate-100 px-1 py-0.5 rounded font-mono">{ADMISSION_SCORES_SLOT.filePath}</code></div>
                <div>錄取標準紀錄：<strong>{ADMISSION_SCORES_SLOT.rowCount} 筆</strong></div>
              </div>
            </div>
          )}

          {/* Sub-view 5: Senior Shares Slot & Moderation Queue */}
          {schoolsSubTab === "shares" && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900 m-0">
                      💬 {SENIOR_SHARES_SLOT.name}
                    </h3>
                    <p className="text-slate-500 text-xs mt-1 mb-0">
                      {SENIOR_SHARES_SLOT.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={SENIOR_SHARES_SLOT.githubEditUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-4 py-2 rounded-full text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] transition"
                    >
                      前往 GitHub 編輯分享 CSV ↗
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
                <div className="text-xs text-slate-600">
                  檔案路徑：<code className="bg-slate-100 px-1 py-0.5 rounded font-mono">{SENIOR_SHARES_SLOT.filePath}</code>
                </div>
              </div>

              {/* D1 Pending Moderation Queue */}
              <AdminModerationQueue initialReviews={reviews} />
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
                  className="px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-xs"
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
                  className="px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-xs"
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
                  className="px-4 py-2 rounded-full text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] transition"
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
                  className="px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-xs"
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
                  className="px-4 py-2 rounded-full text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] transition"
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
                  className="px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-xs"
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
                  className="px-4 py-2 rounded-full text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] transition"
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
                  className="px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-xs"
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
          <div className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-4">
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
