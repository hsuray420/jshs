"use client";

import { useState, useMemo } from "react";
import { DISTRICT_TABS, type SchoolOption } from "./admin-imagekit-manager";
import type { WikipediaCandidateImage, WikipediaSearchResult } from "@/lib/wikipedia-media";

export function AdminAiMediaSearch({
  schools = [],
  schoolsWithImages,
  onPhotoImported,
}: {
  schools?: readonly SchoolOption[];
  schoolsWithImages: Set<string>;
  onPhotoImported: () => void;
}) {
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [filterMissingOnly, setFilterMissingOnly] = useState(true);
  const [districtFilter, setDistrictFilter] = useState("all");
  const [keyword, setKeyword] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<WikipediaSearchResult[]>([]);
  const [importingKey, setImportingKey] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // District counts for quick filter pill badges
  const districtCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    const baseList = filterMissingOnly ? schools.filter((s) => !schoolsWithImages.has(s.code)) : schools;
    counts.all = baseList.length;
    for (const d of DISTRICT_TABS) {
      if (d.id === "all") continue;
      const targetLabel = d.label.replace("區", "");
      counts[d.id] = baseList.filter(
        (s) => s.districtId === d.id || (s.district && s.district.includes(targetLabel))
      ).length;
    }
    return counts;
  }, [schools, filterMissingOnly, schoolsWithImages]);

  // Filter schools for search selection (covers all 15 districts, NO slice truncation)
  const selectableSchools = useMemo(() => {
    let list = schools as readonly SchoolOption[];
    if (filterMissingOnly) {
      list = list.filter((s) => !schoolsWithImages.has(s.code));
    }
    if (districtFilter !== "all") {
      const tab = DISTRICT_TABS.find((d) => d.id === districtFilter);
      const targetLabel = tab ? tab.label.replace("區", "") : districtFilter;
      list = list.filter(
        (s) => s.districtId === districtFilter || (s.district && s.district.includes(targetLabel))
      );
    }
    if (keyword.trim()) {
      const term = keyword.trim().toLowerCase();
      list = list.filter((s) => {
        return (
          s.name.toLowerCase().includes(term) ||
          s.code.includes(term) ||
          (s.city && s.city.toLowerCase().includes(term)) ||
          (s.area && s.area.toLowerCase().includes(term)) ||
          (s.district && s.district.toLowerCase().includes(term)) ||
          (s.searchText && s.searchText.toLowerCase().includes(term))
        );
      });
    }
    return list;
  }, [schools, filterMissingOnly, districtFilter, keyword, schoolsWithImages]);

  // Toggle selection
  const handleToggleCode = (code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleSelectAllVisible = () => {
    const visibleCodes = selectableSchools.slice(0, 15).map((s) => s.code);
    setSelectedCodes((prev) => Array.from(new Set([...prev, ...visibleCodes])).slice(0, 20));
  };

  const handleClearSelection = () => {
    setSelectedCodes([]);
  };

  // Run AI Wikipedia Search
  const handleRunSearch = async () => {
    if (selectedCodes.length === 0) {
      alert("請至少選取一所學校進行搜尋");
      return;
    }

    setIsSearching(true);
    setActionMessage(null);
    setSearchResults([]);

    try {
      const res = await fetch("/api/admin/school-media/wikipedia-search", {
        method: "POST",
        headers: { "Content-Type": "application/json", accept: "application/json" },
        body: JSON.stringify({ schoolCodes: selectedCodes }),
      });

      const data = (await res.json()) as {
        ok: boolean;
        results?: WikipediaSearchResult[];
        error?: string;
      };

      if (res.ok && data.ok && Array.isArray(data.results)) {
        setSearchResults(data.results);
      } else {
        setActionMessage({
          type: "error",
          text: data.error || "維基百科 API 搜尋失敗，請稍後重試",
        });
      }
    } catch (err) {
      setActionMessage({
        type: "error",
        text: err instanceof Error ? err.message : "網路連線異常",
      });
    } finally {
      setIsSearching(false);
    }
  };

  // Import Candidate Photo
  const handleImportPhoto = async (
    schoolCode: string,
    photo: WikipediaCandidateImage,
    directPublish: boolean,
    articleUrl: string
  ) => {
    const key = `${schoolCode}-${photo.fileName}`;
    setImportingKey(key);
    setActionMessage(null);

    try {
      const form = new FormData();
      form.set("action", "import-wikipedia-photo");
      form.set("school_code", schoolCode);
      form.set("source_image_url", photo.sourceImageUrl);
      form.set("source_file_page_url", photo.filePageUrl);
      form.set("source_article_url", articleUrl);
      form.set("author_name", photo.author);
      form.set("license_name", photo.licenseName);
      form.set("license_url", photo.licenseUrl);
      form.set("description", photo.description || `${photo.fileName}`);
      form.set("direct_publish", directPublish ? "true" : "false");

      const res = await fetch("/api/admin/school-media", {
        method: "POST",
        headers: { accept: "application/json" },
        body: form,
      });

      const data = (await res.json()) as { ok: boolean; status?: string; error?: string };

      if (res.ok && data.ok) {
        setActionMessage({
          type: "success",
          text: directPublish
            ? `已成功將「${photo.fileName}」核准並發布至學校封面！`
            : `已將「${photo.fileName}」加入待審核草稿清單！`,
        });
        onPhotoImported();
      } else {
        setActionMessage({
          type: "error",
          text: data.error || data.status || "匯入失敗，請稍後重試",
        });
      }
    } catch (err) {
      setActionMessage({
        type: "error",
        text: err instanceof Error ? err.message : "網路連線異常",
      });
    } finally {
      setImportingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 頂部操作與學校篩選列 */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900 m-0 flex items-center gap-2">
              <span>🤖</span>
              <span>AI 自動搜尋維基百科與維基共享資源學校實景照片</span>
            </h3>
            <p className="text-slate-500 text-xs mt-1 mb-0">
              透過 MediaWiki API 即時檢索學校正式條目與 Commons 原始檔案，逐張解析作者、CC 授權與授權條款網址。
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRunSearch}
              disabled={isSearching || selectedCodes.length === 0}
              className="px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-40 transition shadow-xs flex items-center gap-2 cursor-pointer shrink-0"
              style={{ backgroundColor: "#0071e3", color: "#ffffff" }}
            >
              {isSearching ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  <span>AI 搜尋中...</span>
                </>
              ) : (
                <>
                  <span>🔍</span>
                  <span>開始搜尋選定學校 ({selectedCodes.length})</span>
                </>
              )}
            </button>
          </div>
        </div>

        {actionMessage && (
          <div
            className={`p-3 rounded-xl text-xs font-bold ${
              actionMessage.type === "success"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                : "bg-rose-50 text-rose-800 border border-rose-200"
            }`}
          >
            {actionMessage.text}
          </div>
        )}

        {/* 學校篩選控制列 */}
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">
                快篩模式
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setFilterMissingOnly(true)}
                  className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-semibold border cursor-pointer transition ${
                    filterMissingOnly
                      ? "bg-amber-50 text-amber-900 border-amber-300 font-bold"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  🟠 僅看尚無照片學校
                </button>
                <button
                  type="button"
                  onClick={() => setFilterMissingOnly(false)}
                  className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-semibold border cursor-pointer transition ${
                    !filterMissingOnly
                      ? "bg-blue-50 text-blue-900 border-blue-300 font-bold"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  全部學校
                </button>
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-slate-700 block mb-1">
                關鍵字快速搜尋
              </label>
              <input
                type="text"
                placeholder="輸入校名、代碼、縣市或地區..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-end gap-2">
              <button
                type="button"
                onClick={handleSelectAllVisible}
                disabled={selectableSchools.length === 0}
                className="flex-1 py-1.5 px-3 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 disabled:opacity-40 cursor-pointer h-[34px]"
              >
                勾選當前前 15 所
              </button>
              {selectedCodes.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearSelection}
                  className="py-1.5 px-3 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer h-[34px]"
                >
                  清除 ({selectedCodes.length})
                </button>
              )}
            </div>
          </div>

          {/* 15 就學區快篩膠囊列 (全臺 15 就學區均有專屬膠囊與數量) */}
          <div className="pt-1 border-t border-slate-100">
            <div className="text-[11px] font-semibold text-slate-500 mb-1.5 flex items-center justify-between">
              <span>就學區篩選 (點擊切換全臺 15 就學區)</span>
              <span className="text-slate-400 font-normal">
                {districtFilter === "all" ? "全臺所有就學區" : DISTRICT_TABS.find((t) => t.id === districtFilter)?.label} · 符合 {selectableSchools.length} 所
              </span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 scrollbar-none">
              {DISTRICT_TABS.map((tab) => {
                const isSelected = districtFilter === tab.id;
                const count = districtCounts[tab.id] ?? 0;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDistrictFilter(tab.id)}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-150 cursor-pointer flex items-center gap-1.5 ${
                      isSelected
                        ? "bg-[#0071e3] text-white shadow-xs font-bold"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                    }`}
                    style={isSelected ? { backgroundColor: "#0071e3", color: "#ffffff" } : undefined}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                        isSelected ? "bg-white/20 text-white" : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 學校清單可勾選網格 (完整顯示，無強制截斷) */}
        <div className="space-y-1 pt-2">
          <div className="text-[11px] text-slate-500 font-medium flex items-center justify-between">
            <span>
              符合條件學校 ({selectableSchools.length} 所) · 已選定 {selectedCodes.length} 所
            </span>
            <span className="text-slate-400">點擊學校卡片即可選取，完成後點擊右上「開始搜尋」</span>
          </div>

          <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-200 p-2 bg-slate-50/50 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5">
            {selectableSchools.map((s) => {
              const isChecked = selectedCodes.includes(s.code);
              const hasImg = schoolsWithImages.has(s.code);

              return (
                <button
                  key={s.code}
                  type="button"
                  onClick={() => handleToggleCode(s.code)}
                  className={`text-left p-2 rounded-lg text-xs transition flex items-center justify-between gap-1.5 cursor-pointer border ${
                    isChecked
                      ? "bg-blue-50 border-blue-400 text-blue-950 font-bold shadow-2xs"
                      : "bg-white hover:bg-slate-100/80 border-slate-200 text-slate-700"
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-1.5">
                    <span className="text-[11px] font-bold text-blue-600">{isChecked ? "☑" : "☐"}</span>
                    <span className="truncate">{s.name}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {s.district && (
                      <span className="text-[9px] px-1 py-0.2 rounded bg-slate-100 text-slate-500 font-normal">
                        {s.district.replace("區", "")}
                      </span>
                    )}
                    <span
                      className={`text-[9px] px-1.5 py-0.2 rounded font-bold ${
                        hasImg
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {hasImg ? "已有" : "無圖"}
                    </span>
                  </div>
                </button>
              );
            })}
            {selectableSchools.length === 0 && (
              <div className="col-span-full py-8 text-center text-xs text-slate-400">
                此篩選條件下無符合學校
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 搜尋結果呈現區 */}
      {searchResults.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-bold text-slate-900 m-0">
              維基百科檢索結果清單（共 {searchResults.length} 所學校）
            </h4>
            <span className="text-xs text-slate-500 font-medium">
              請逐張檢視候選照片、作者與授權條款，確認無誤後點選核准發布。
            </span>
          </div>

          <div className="space-y-4">
            {searchResults.map((result) => {
              const hasPhotos = result.candidateImages.length > 0;

              return (
                <div
                  key={result.schoolCode}
                  className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-2xs space-y-4"
                >
                  {/* 學校條目匹配標題列 */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-bold text-slate-950">
                          {result.schoolName}
                        </span>
                        <span className="text-xs font-mono text-slate-400">
                          #{result.schoolCode}
                        </span>
                        {result.city && (
                          <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-semibold">
                            {result.city}
                          </span>
                        )}
                      </div>

                      {result.articleTitle ? (
                        <div className="text-xs text-slate-600 mt-1 flex items-center gap-2">
                          <span className="font-semibold text-slate-800">匹配條目：</span>
                          <a
                            href={result.articleUrl || "#"}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[#0071e3] font-bold hover:underline"
                          >
                            {result.articleTitle} ↗
                          </a>
                          <span
                            className={`text-[10px] px-2 py-0.2 rounded-full font-bold ${
                              result.matchConfidence === "high"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-sky-100 text-sky-800"
                            }`}
                          >
                            置信度: {result.matchConfidence}
                          </span>
                        </div>
                      ) : (
                        <div className="text-xs text-rose-600 mt-1 font-medium">
                          ✕ {result.matchReason}
                        </div>
                      )}
                    </div>

                    <div className="shrink-0">
                      <span
                        className={`text-xs px-3 py-1 rounded-full font-bold border ${
                          hasPhotos
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        }`}
                      >
                        {hasPhotos
                          ? `✓ 找到 ${result.candidateImages.length} 張候選照片`
                          : "⚪ 無合適校園照片"}
                      </span>
                    </div>
                  </div>

                  {/* 候選照片網格 */}
                  {hasPhotos ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {result.candidateImages.map((photo) => {
                        const isEligible = photo.eligibilityStatus === "eligible";
                        const isPending = photo.eligibilityStatus === "pending";
                        const isKeyLoading = importingKey === `${result.schoolCode}-${photo.fileName}`;

                        return (
                          <div
                            key={photo.fileName}
                            className={`p-3.5 rounded-xl border flex flex-col justify-between transition ${
                              isEligible
                                ? "bg-white border-slate-200 hover:border-blue-400"
                                : "bg-slate-50/70 border-slate-200/70 opacity-80"
                            }`}
                          >
                            <div className="space-y-2">
                              {/* 照片預覽 */}
                              <div className="relative aspect-video rounded-lg overflow-hidden bg-slate-100 border border-slate-100">
                                <img
                                  src={photo.thumbnailUrl}
                                  alt={photo.description || photo.fileName}
                                  className="w-full h-full object-cover"
                                  loading="lazy"
                                />
                                {photo.isRecommendedCover && (
                                  <span className="absolute top-2 left-2 bg-[#0071e3] text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs">
                                    ★ 推薦校園封面
                                  </span>
                                )}
                              </div>

                              {/* 檔案名稱與規格 */}
                              <div>
                                <div className="text-xs font-bold text-slate-900 truncate" title={photo.fileName}>
                                  {photo.fileName}
                                </div>
                                <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                                  {photo.width} × {photo.height}px
                                </div>
                              </div>

                              {/* 授權標籤與作者資訊 */}
                              <div className="space-y-1 text-xs">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span
                                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                                      isEligible
                                        ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                                        : isPending
                                        ? "bg-amber-100 text-amber-900 border-amber-300"
                                        : "bg-rose-100 text-rose-900 border-rose-300"
                                    }`}
                                  >
                                    {isEligible ? "🟢 " : isPending ? "🟠 " : "🔴 "}
                                    {photo.licenseName || "授權待確認"}
                                  </span>
                                  {photo.licenseUrl && (
                                    <a
                                      href={photo.licenseUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-[10px] text-blue-600 hover:underline"
                                    >
                                      條款全文 ↗
                                    </a>
                                  )}
                                </div>

                                <div className="text-slate-600">
                                  <span className="font-semibold text-slate-800">作者：</span>
                                  <span>{photo.author}</span>
                                </div>

                                {photo.description && (
                                  <div className="text-[11px] text-slate-500 line-clamp-2" title={photo.description}>
                                    {photo.description}
                                  </div>
                                )}

                                <div className="text-[10px] text-slate-400">
                                  <a
                                    href={photo.filePageUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-slate-500 hover:text-blue-600 hover:underline"
                                  >
                                    檢視 Commons 檔案原始頁 ↗
                                  </a>
                                </div>

                                <div className="text-[10px] text-slate-500 bg-slate-50 p-1.5 rounded border border-slate-100">
                                  {photo.eligibilityReason}
                                </div>
                              </div>
                            </div>

                            {/* 操作按鈕 */}
                            <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center gap-2">
                              {isEligible ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleImportPhoto(
                                        result.schoolCode,
                                        photo,
                                        false,
                                        result.articleUrl || ""
                                      )
                                    }
                                    disabled={isKeyLoading}
                                    className="flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition cursor-pointer"
                                  >
                                    {isKeyLoading ? "存入中..." : "存為草稿"}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleImportPhoto(
                                        result.schoolCode,
                                        photo,
                                        true,
                                        result.articleUrl || ""
                                      )
                                    }
                                    disabled={isKeyLoading}
                                    className="flex-1 py-1.5 px-2 rounded-lg text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-xs cursor-pointer"
                                    style={{ backgroundColor: "#0071e3", color: "#ffffff" }}
                                  >
                                    {isKeyLoading ? "發布中..." : "🚀 核准並發布"}
                                  </button>
                                </>
                              ) : (
                                <div className="w-full text-center py-1.5 text-[11px] text-rose-600 font-medium bg-rose-50 rounded border border-rose-100">
                                  ✕ 此素材授權不符，嚴禁自動發布
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="py-6 text-center text-slate-400 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200">
                      該條目未收錄合適的校園實景相片（或僅有圖標徽章與事件圖片）。建議採用人工上傳或校方官方照片。
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
