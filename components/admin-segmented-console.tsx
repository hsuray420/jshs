"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { SchoolReview } from "@/db/school-review-store";
import {
  REGIONAL_SCHOOL_SLOTS,
  MAP_COORDINATES_SLOT,
  ADMISSION_SCORES_SLOT,
  SENIOR_SHARES_SLOT,
} from "@/lib/csv-data-registry";
import { AdminModerationQueue } from "./admin-moderation-queue";
import { AdminImageKitManager, type SchoolOption } from "./admin-imagekit-manager";

export type AdminSlotTab = "schools" | "photos" | "map" | "scores" | "shares";

export function AdminSegmentedConsole({
  reviews,
  dataReportsCount,
  defaultTab = "schools",
  schools = [],
}: {
  reviews: readonly SchoolReview[];
  dataReportsCount: number;
  defaultTab?: AdminSlotTab;
  schools?: readonly SchoolOption[];
}) {
  const searchParams = useSearchParams();
  const urlTab = searchParams?.get("tab") as AdminSlotTab | null;
  const [userTab, setUserTab] = useState<AdminSlotTab | null>(null);

  const activeTab: AdminSlotTab = userTab ?? (
    (urlTab && ["schools", "photos", "map", "scores", "shares"].includes(urlTab))
      ? (urlTab as AdminSlotTab)
      : defaultTab
  );

  const handleTabChange = (tab: AdminSlotTab) => {
    setUserTab(tab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab);
      window.history.pushState(null, "", url.toString());
    }
  };

  const totalRegionalSchools = REGIONAL_SCHOOL_SLOTS.reduce(
    (sum, slot) => sum + slot.rowCount,
    0
  );

  return (
    <div className="space-y-8">
      {/* 1. Apple Minimalist Overview Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 m-0">
            四大核心功能資料中控台
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm mt-1 mb-0">
            全站嚴格依功能切分為 4 個獨立分割槽。點擊「前往 GitHub 編輯 ↗」可直接修改對應 CSV，Commit 後自動觸發建置釋出。
          </p>
        </div>

        <div className="flex items-center gap-2">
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

      {/* 2. Apple Segmented Control (分頁膠囊切換) */}
      <div className="flex justify-center">
        <nav
          aria-label="5 大功能分割槽切換"
          className="inline-flex p-1.5 rounded-2xl bg-slate-200/80 border border-slate-300/70 shadow-inner gap-1 max-w-full overflow-x-auto"
        >
          <button
            type="button"
            onClick={() => handleTabChange("schools")}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === "schools"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span>🏫</span>
            <span>【找學校】15 區 CSV 插槽</span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                activeTab === "schools"
                  ? "bg-blue-50 text-blue-700"
                  : "bg-slate-300/60 text-slate-600"
              }`}
            >
              15 區 · {totalRegionalSchools} 校
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("photos")}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === "photos"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span>🖼️</span>
            <span>【校園相片】ImageKit 圖庫</span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                activeTab === "photos"
                  ? "bg-sky-50 text-sky-700"
                  : "bg-slate-300/60 text-slate-600"
              }`}
            >
              CDN 直連
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("map")}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === "map"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span>🗺️</span>
            <span>【學校地圖】座標主檔</span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                activeTab === "map"
                  ? "bg-indigo-50 text-indigo-700"
                  : "bg-slate-300/60 text-slate-600"
              }`}
            >
              {MAP_COORDINATES_SLOT.rowCount} 筆
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("scores")}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === "scores"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span>📊</span>
            <span>【歷年錄取成績】落點庫</span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                activeTab === "scores"
                  ? "bg-purple-50 text-purple-700"
                  : "bg-slate-300/60 text-slate-600"
              }`}
            >
              {ADMISSION_SCORES_SLOT.rowCount} 筆
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleTabChange("shares")}
            className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === "shares"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span>💬</span>
            <span>【學長姐分享】審核與分享庫</span>
            {reviews.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px] font-bold">
                {reviews.length} 待審
              </span>
            )}
          </button>
        </nav>
      </div>

      {/* =========================================================================
          分割槽 1：【找學校】15 就學區獨立 CSV 槽 (15 District Slots)
      ========================================================================= */}
      {activeTab === "schools" && (
        <section aria-label="找學校 15 就學區獨立 CSV 槽" className="space-y-6 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 tracking-wide uppercase mb-1">
                <span>分割槽 1</span>
                <span>·</span>
                <span>15 就學區獨立維護 (Single Source of Truth)</span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 m-0">
                【找學校】15 就學區學校詳細資料 CSV
              </h2>
              <p className="text-slate-500 text-xs mt-1 mb-0">
                每一就學區為一獨立 CSV 檔案，改哪一區就只動該區；嚴禁雜揉合併成大總表。點擊「前往 GitHub 編輯」可直接線上編輯 Commit。
              </p>
            </div>
            <div className="shrink-0">
              <span className="text-xs font-bold text-blue-700 bg-blue-50 px-3.5 py-1.5 rounded-full border border-blue-200/60">
                15 區獨立插槽 · 共 {totalRegionalSchools} 筆學校
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {REGIONAL_SCHOOL_SLOTS.map((slot) => {
              const isAvailable = slot.status === "available";
              return (
                <article
                  key={slot.id}
                  className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-2xs flex flex-col justify-between transition hover:shadow-md hover:border-slate-300"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-base font-bold text-slate-900">
                        {slot.name}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          isAvailable
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200/50"
                            : "bg-amber-50 text-amber-700 border border-amber-200/50"
                        }`}
                      >
                        {isAvailable ? `已啟用 · ${slot.rowCount} 校` : `資料驗證中 · ${slot.rowCount} 校`}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-400 font-mono mb-2.5">
                      {slot.schoolYear} 學年度 · 代碼 #{slot.id}
                    </div>

                    <div className="bg-slate-50 rounded-xl p-3 mb-4 border border-slate-100">
                      <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                        獨立 CSV 檔案路徑
                      </div>
                      <code className="text-[11px] font-mono text-slate-700 break-all leading-snug block">
                        {slot.csvPath}
                      </code>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                    <a
                      href={slot.githubEditUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="admin-btn-primary flex-1 text-center px-4 py-2.5 rounded-full text-xs font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-xs"
                      style={{ color: "#ffffff", backgroundColor: "#0071e3" }}
                    >
                      <span className="!text-white text-white font-bold" style={{ color: "#ffffff" }}>
                        前往 GitHub 編輯此區 CSV ↗
                      </span>
                    </a>
                    <Link
                      href={`/schools?district=${slot.id}`}
                      className="px-3 py-2 rounded-full text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition"
                      title="在前台檢視此區"
                    >
                      前台
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* =========================================================================
          分割槽：【校園相片】ImageKit 雲端圖庫專屬工作台 (Photos Slot)
      ========================================================================= */}
      {activeTab === "photos" && (
        <section aria-label="校園相片 ImageKit 雲端圖庫專屬工作台" className="space-y-6 animate-fadeIn">
          <AdminImageKitManager schools={schools} />
        </section>
      )}

      {/* =========================================================================
          分割槽 2：【學校地圖】經緯度座標 CSV 槽
      ========================================================================= */}
      {activeTab === "map" && (
        <section aria-label="學校地圖經緯度座標 CSV 槽" className="space-y-6 animate-fadeIn">
          <div className="rounded-2xl bg-white border border-slate-200/90 p-7 shadow-2xs">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 pb-6 border-b border-slate-100">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 tracking-wide uppercase mb-1">
                  <span>分割槽 2</span>
                  <span>·</span>
                  <span>學校地圖定位專屬檔案</span>
                </div>
                <h2 className="text-2xl font-bold text-slate-900 m-0">
                  {MAP_COORDINATES_SLOT.name}
                </h2>
                <p className="text-slate-500 text-sm max-w-2xl leading-relaxed m-0">
                  {MAP_COORDINATES_SLOT.description}
                </p>
              </div>

              <div className="shrink-0 flex flex-col items-end gap-1.5">
                <span className="text-sm font-bold text-indigo-700 bg-indigo-50 px-3.5 py-1.5 rounded-full border border-indigo-200/60">
                  {MAP_COORDINATES_SLOT.rowCount} 筆已定位座標
                </span>
                <span className="text-xs text-slate-400">
                  {MAP_COORDINATES_SLOT.columnsCount} 欄位標準規範 · 官方 TGOS 比對
                </span>
              </div>
            </div>

            <div className="my-6 p-4 rounded-xl bg-slate-50 border border-slate-100">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                專屬座標 CSV 檔案路徑
              </div>
              <code className="text-sm font-mono text-slate-800 break-all block">
                {MAP_COORDINATES_SLOT.filePath}
              </code>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={MAP_COORDINATES_SLOT.githubEditUrl}
                target="_blank"
                rel="noreferrer"
                className="admin-btn-primary px-6 py-2.5 rounded-full text-xs sm:text-sm font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-xs"
                style={{ color: "#ffffff", backgroundColor: "#0071e3" }}
              >
                <span className="!text-white text-white font-bold" style={{ color: "#ffffff" }}>
                  前往 GitHub 編輯座標 CSV ↗
                </span>
              </a>
              <a
                href={MAP_COORDINATES_SLOT.githubRawUrl}
                target="_blank"
                rel="noreferrer"
                className="px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition shadow-2xs"
              >
                下載原始 CSV ↓
              </a>
              <Link
                href="/schools/map"
                className="px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
              >
                查看前台地圖 ↗
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* =========================================================================
          分割槽 3：【歷年錄取成績】分數落點 CSV 槽
      ========================================================================= */}
      {activeTab === "scores" && (
        <section aria-label="歷年錄取成績分數落點 CSV 槽" className="space-y-6 animate-fadeIn">
          <div className="rounded-2xl bg-white border border-slate-200/90 p-7 shadow-2xs">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 pb-6 border-b border-slate-100">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-600 tracking-wide uppercase mb-1">
                  <span>分割槽 3</span>
                  <span>·</span>
                  <span>歷年落點資料庫</span>
                </div>
                <h2 className="text-2xl font-bold text-slate-900 m-0">
                  {ADMISSION_SCORES_SLOT.name}
                </h2>
                <p className="text-slate-500 text-sm max-w-2xl leading-relaxed m-0">
                  {ADMISSION_SCORES_SLOT.description}
                </p>
              </div>

              <div className="shrink-0 flex flex-col items-end gap-1.5">
                <span className="text-sm font-bold text-purple-700 bg-purple-50 px-3.5 py-1.5 rounded-full border border-purple-200/60">
                  {ADMISSION_SCORES_SLOT.rowCount} 筆落點標準
                </span>
                <span className="text-xs text-slate-400">
                  {ADMISSION_SCORES_SLOT.columnsCount} 欄位標準規範
                </span>
              </div>
            </div>

            <div className="my-6 p-4 rounded-xl bg-slate-50 border border-slate-100">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                專屬歷年錄取分數 CSV 檔案路徑
              </div>
              <code className="text-sm font-mono text-slate-800 break-all block">
                {ADMISSION_SCORES_SLOT.filePath}
              </code>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={ADMISSION_SCORES_SLOT.githubEditUrl}
                target="_blank"
                rel="noreferrer"
                className="admin-btn-primary px-6 py-2.5 rounded-full text-xs sm:text-sm font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-xs"
                style={{ color: "#ffffff", backgroundColor: "#0071e3" }}
              >
                <span className="!text-white text-white font-bold" style={{ color: "#ffffff" }}>
                  前往 GitHub 編輯成績 CSV ↗
                </span>
              </a>
              <a
                href={ADMISSION_SCORES_SLOT.githubRawUrl}
                target="_blank"
                rel="noreferrer"
                className="px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition shadow-2xs"
              >
                下載原始 CSV ↓
              </a>
              <Link
                href="/scores/history"
                className="px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
              >
                查看前台歷年落點 ↗
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* =========================================================================
          分割槽 4：【學長姐分享】經驗分享 CSV 與稽核槽
      ========================================================================= */}
      {activeTab === "shares" && (
        <section aria-label="學長姐分享經驗分享 CSV 與稽核槽" className="space-y-6 animate-fadeIn">
          {/* 4A. 上半部：待稽核投稿清單 */}
          <div className="rounded-2xl bg-white border border-slate-200/90 p-7 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 tracking-wide uppercase mb-1">
                  <span>分割槽 4A</span>
                  <span>·</span>
                  <span>投稿審核工作台</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 m-0">
                  待稽核經驗分享清單
                </h2>
                <p className="text-slate-500 text-xs mt-1 mb-0">
                  學生前台投稿先進待稽核區，經審核點擊「核准並寫入 CSV」直接產生標準列並複製至剪貼簿；點「退回刪除」則剔除。
                </p>
              </div>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200/60">
                {reviews.length} 筆待審核投稿
              </span>
            </div>

            <AdminModerationQueue initialReviews={reviews} />
          </div>

          {/* 4B. 下半部：正式 CSV 檔案插槽 */}
          <div className="rounded-2xl bg-white border border-slate-200/90 p-7 shadow-2xs">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-6 pb-6 border-b border-slate-100">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 tracking-wide uppercase mb-1">
                  <span>分割槽 4B</span>
                  <span>·</span>
                  <span>正式發布資料庫</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 m-0">
                  {SENIOR_SHARES_SLOT.name}
                </h2>
                <p className="text-slate-500 text-xs max-w-2xl leading-relaxed m-0">
                  {SENIOR_SHARES_SLOT.description}
                </p>
              </div>

              <div className="shrink-0 flex flex-col items-end gap-1.5">
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200/60">
                  已審核發布資料庫
                </span>
                <span className="text-xs text-slate-400">
                  {SENIOR_SHARES_SLOT.columnsCount} 欄位標準規範
                </span>
              </div>
            </div>

            <div className="my-6 p-4 rounded-xl bg-slate-50 border border-slate-100">
              <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                專屬經驗分享 CSV 檔案路徑
              </div>
              <code className="text-xs font-mono text-slate-800 break-all block">
                {SENIOR_SHARES_SLOT.filePath}
              </code>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={SENIOR_SHARES_SLOT.githubEditUrl}
                target="_blank"
                rel="noreferrer"
                className="admin-btn-primary px-6 py-2.5 rounded-full text-xs sm:text-sm font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-xs"
                style={{ color: "#ffffff", backgroundColor: "#0071e3" }}
              >
                <span className="!text-white text-white font-bold" style={{ color: "#ffffff" }}>
                  前往 GitHub 編輯分享 CSV ↗
                </span>
              </a>
              <a
                href={SENIOR_SHARES_SLOT.githubRawUrl}
                target="_blank"
                rel="noreferrer"
                className="px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition shadow-2xs"
              >
                下載原始 CSV ↓
              </a>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
