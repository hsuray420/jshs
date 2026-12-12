"use client";

import { useState, useMemo, useEffect, useRef } from "react";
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

  // Stepper & Review Mode State
  const [hasCompletedSearch, setHasCompletedSearch] = useState(false);
  const [isReviewing, setIsReviewing] = useState(false);
  const [currentReviewIndex, setCurrentReviewIndex] = useState(0);
  const [viewMode, setViewMode] = useState<"stepper" | "list">("stepper");
  const [reviewedCodes, setReviewedCodes] = useState<Set<string>>(new Set());

  // Inline Direct Upload State (for currently reviewed school)
  const [inlineFile, setInlineFile] = useState<File | null>(null);
  const [inlinePreviewUrl, setInlinePreviewUrl] = useState<string | null>(null);
  const [inlineAuthorName, setInlineAuthorName] = useState("學校官方");
  const [inlineLicense, setInlineLicense] = useState("學校官方公開／JSHS 授權");
  const [inlineSourceUrl, setInlineSourceUrl] = useState("");
  const [inlineModificationNotes, setInlineModificationNotes] = useState("照片依介面卡片規格調適呈現");
  const [isInlineUploading, setIsInlineUploading] = useState(false);
  const inlineFileInputRef = useRef<HTMLInputElement>(null);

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

  // Candidate stats for search results
  const candidateStats = useMemo(() => {
    let withPhotos = 0;
    for (const r of searchResults) {
      if (r.candidateImages && r.candidateImages.length > 0) withPhotos++;
    }
    return {
      withPhotos,
      withoutPhotos: searchResults.length - withPhotos,
    };
  }, [searchResults]);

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
    setHasCompletedSearch(false);
    setIsReviewing(false);
    setCurrentReviewIndex(0);
    setReviewedCodes(new Set());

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
        setHasCompletedSearch(true);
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

  // Start Reviewing (enters one-school-at-a-time inspection mode)
  const handleStartReview = () => {
    setIsReviewing(true);
    setCurrentReviewIndex(0);
    setTimeout(() => {
      document.getElementById("ai-review-station")?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  };

  // Advance to next school in stepper
  const handleNextSchool = () => {
    // Clear inline upload file
    if (inlinePreviewUrl) URL.revokeObjectURL(inlinePreviewUrl);
    setInlineFile(null);
    setInlinePreviewUrl(null);
    if (inlineFileInputRef.current) inlineFileInputRef.current.value = "";

    if (currentReviewIndex < searchResults.length - 1) {
      setCurrentReviewIndex((prev) => prev + 1);
    }
  };

  const handlePrevSchool = () => {
    if (inlinePreviewUrl) URL.revokeObjectURL(inlinePreviewUrl);
    setInlineFile(null);
    setInlinePreviewUrl(null);
    if (inlineFileInputRef.current) inlineFileInputRef.current.value = "";

    if (currentReviewIndex > 0) {
      setCurrentReviewIndex((prev) => prev - 1);
    }
  };

  // Import Candidate Photo from Wikipedia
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
        setReviewedCodes((prev) => new Set([...prev, schoolCode]));
        setActionMessage({
          type: "success",
          text: directPublish
            ? `✓ 已成功將相片發布為「${photo.fileName}」學校封面！`
            : `✓ 已將「${photo.fileName}」加入待審核草稿清單！`,
        });
        onPhotoImported();

        // Automatically advance to next school if in stepper mode
        if (viewMode === "stepper" && currentReviewIndex < searchResults.length - 1) {
          setTimeout(() => {
            handleNextSchool();
          }, 600);
        }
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

  // Process file for inline manual upload (supports file pick, drag-and-drop, and Cmd/Ctrl+V paste)
  const processInlineFile = (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      alert("檔案大小超過 5MB 限制");
      return;
    }
    const isAllowed = file.type.startsWith("image/") || /\.(jpe?g|png|webp|avif)$/i.test(file.name);
    if (!isAllowed) {
      alert("僅支援 JPEG、PNG、WebP 或 AVIF 格式圖片");
      return;
    }
    if (inlinePreviewUrl) URL.revokeObjectURL(inlinePreviewUrl);
    setInlineFile(file);
    setInlinePreviewUrl(URL.createObjectURL(file));
  };

  // Clipboard Paste Support (Cmd/Ctrl + V) when in review mode
  useEffect(() => {
    function handlePaste(event: ClipboardEvent) {
      if (!isReviewing) return;
      const imageItem = Array.from(event.clipboardData?.items || []).find(
        (item) => item.kind === "file" && (item.type.startsWith("image/") || /\.(jpe?g|png|webp|avif)$/i.test(item.getAsFile()?.name || ""))
      );
      if (imageItem) {
        const file = imageItem.getAsFile();
        if (file) {
          event.preventDefault();
          processInlineFile(file);
        }
      }
    }
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [isReviewing, currentReviewIndex, inlinePreviewUrl]);

  // Handle Inline Direct Upload for a specific school
  const handleInlineUpload = async (schoolCode: string, schoolName: string, directPublish: boolean) => {
    if (!inlineFile) {
      alert("請先選擇或貼上相片檔案");
      return;
    }

    setIsInlineUploading(true);
    setActionMessage(null);

    try {
      const form = new FormData();
      form.set("school_code", schoolCode);
      form.set("image", inlineFile);
      form.set("source", inlineSourceUrl ? "official-school-site" : "jshs-owned");
      form.set("source_type", inlineSourceUrl ? "official-school-site" : "jshs-owned");
      form.set("source_url", inlineSourceUrl);
      form.set("author_name", inlineAuthorName.trim() || "學校官方");
      form.set("credit", inlineAuthorName.trim() || "學校官方");
      form.set("license", inlineLicense.trim());
      form.set("license_name", inlineLicense.trim());
      form.set("alt", `${schoolName}校園實景照片`);
      form.set("modification_notes", inlineModificationNotes.trim());
      form.set("action", directPublish ? "upload-direct" : "upload-draft");
      form.set("direct_publish", directPublish ? "true" : "false");

      const res = await fetch("/api/admin/school-media", {
        method: "POST",
        headers: { accept: "application/json" },
        body: form,
      });

      const data = (await res.json()) as { ok: boolean; status?: string; error?: string };

      if (res.ok && data.ok) {
        setReviewedCodes((prev) => new Set([...prev, schoolCode]));
        setActionMessage({
          type: "success",
          text: directPublish
            ? `✓ 已成功上傳至 ImageKit 並發布「${schoolName}」封面！`
            : `✓ 已成功為「${schoolName}」儲存相片草稿！`,
        });

        // Clean up inline upload form
        if (inlinePreviewUrl) URL.revokeObjectURL(inlinePreviewUrl);
        setInlineFile(null);
        setInlinePreviewUrl(null);
        if (inlineFileInputRef.current) inlineFileInputRef.current.value = "";
        onPhotoImported();

        // Advance to next school if in stepper
        if (viewMode === "stepper" && currentReviewIndex < searchResults.length - 1) {
          setTimeout(() => {
            handleNextSchool();
          }, 600);
        }
      } else {
        setActionMessage({
          type: "error",
          text: data.error || data.status || "上傳失敗，請稍後重試",
        });
      }
    } catch (err) {
      setActionMessage({
        type: "error",
        text: err instanceof Error ? err.message : "網路連線異常",
      });
    } finally {
      setIsInlineUploading(false);
    }
  };

  const currentSchool = searchResults[currentReviewIndex];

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
              MediaWiki API 即時檢索全臺 15 就學區學校條目，自動驗證自由商業授權（CC BY、CC BY-SA、CC0、公有領域）。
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

        {/* 篩選與就學區切換控制列 */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 flex-wrap">
              <label className="flex items-center gap-1.5 cursor-pointer text-slate-700 font-semibold select-none">
                <input
                  type="checkbox"
                  checked={filterMissingOnly}
                  onChange={(e) => setFilterMissingOnly(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500"
                />
                <span>僅顯示「無圖片」學校</span>
              </label>

              <span className="text-slate-300 hidden sm:inline">|</span>

              <button
                type="button"
                onClick={handleSelectAllVisible}
                className="text-xs text-[#0071e3] font-semibold hover:underline cursor-pointer"
              >
                選取當前分區前 15 所
              </button>

              <button
                type="button"
                onClick={handleClearSelection}
                className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                清除勾選 ({selectedCodes.length})
              </button>
            </div>

            <div className="w-full sm:w-64">
              <input
                type="text"
                placeholder="搜尋校名、代碼、縣市..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* 15 就學區水平滾動分頁標籤 */}
          <div className="pt-1">
            <div className="text-[11px] font-bold text-slate-500 mb-1.5 flex items-center justify-between">
              <span>全臺 15 就學區快速切換：</span>
              <span className="text-slate-400 font-normal">點擊標籤即時切換目標區域學校</span>
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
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

        {/* 搜尋完成橫幅：不直接向下展開，出現「查看結果」按鈕 */}
        {hasCompletedSearch && searchResults.length > 0 && !isReviewing && (
          <div className="mt-4 p-4 rounded-2xl bg-gradient-to-r from-blue-50 via-sky-50 to-indigo-50 border border-blue-200/90 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-2xl bg-[#0071e3] text-white flex items-center justify-center font-bold text-lg shadow-xs shrink-0">
                ✓
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900">
                  AI 檢索完成！共檢索 {searchResults.length} 所學校
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  找到候選相片：<strong className="text-emerald-700">{candidateStats.withPhotos}</strong> 所 · 未收錄相片：<strong className="text-amber-700">{candidateStats.withoutPhotos}</strong> 所
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleStartReview}
              className="px-6 py-2.5 rounded-full font-bold text-xs sm:text-sm text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-xs flex items-center justify-center gap-2 cursor-pointer shrink-0"
              style={{ backgroundColor: "#0071e3", color: "#ffffff" }}
            >
              <span>👀 查看結果（開始逐校審核）</span>
              <span>→</span>
            </button>
          </div>
        )}
      </div>

      {/* Global Action Message */}
      {actionMessage && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold flex items-center justify-between shadow-2xs ${
            actionMessage.type === "success"
              ? "bg-emerald-50 text-emerald-900 border border-emerald-200"
              : "bg-rose-50 text-rose-900 border border-rose-200"
          }`}
        >
          <span>{actionMessage.text}</span>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="text-slate-400 hover:text-slate-700 ml-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* 逐校審核與結果呈現工作台 (Station) */}
      {isReviewing && searchResults.length > 0 && (
        <div id="ai-review-station" className="space-y-4 scroll-mt-6">
          {/* 審核台頂部控制列 */}
          <div className="rounded-2xl bg-white border border-slate-200/90 p-4 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#0071e3] text-white">
                學校 {currentReviewIndex + 1} / {searchResults.length}
              </span>
              <span className="text-xs text-slate-500 font-medium">
                已審核：{reviewedCodes.size} 所 · 待審核：{searchResults.length - reviewedCodes.size} 所
              </span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* 視圖切換 */}
              <div className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setViewMode("stepper")}
                  className={`px-3 py-1 rounded-md transition ${
                    viewMode === "stepper"
                      ? "bg-white text-slate-900 font-bold shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  逐校審核模式
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={`px-3 py-1 rounded-md transition ${
                    viewMode === "list"
                      ? "bg-white text-slate-900 font-bold shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  全覽清單模式
                </button>
              </div>

              {/* 快速跳轉下拉選單 */}
              <select
                value={currentReviewIndex}
                onChange={(e) => setCurrentReviewIndex(Number(e.target.value))}
                className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700"
              >
                {searchResults.map((r, idx) => (
                  <option key={r.schoolCode} value={idx}>
                    {idx + 1}. {r.schoolName} {reviewedCodes.has(r.schoolCode) ? "✓" : ""}
                  </option>
                ))}
              </select>

              {/* 步進導航按鈕 */}
              <button
                type="button"
                disabled={currentReviewIndex === 0}
                onClick={handlePrevSchool}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 transition cursor-pointer"
              >
                ← 上一所
              </button>

              <button
                type="button"
                onClick={handleNextSchool}
                disabled={currentReviewIndex >= searchResults.length - 1}
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-[#0071e3] bg-blue-50 hover:bg-blue-100 border border-blue-200 disabled:opacity-40 transition cursor-pointer"
              >
                {currentReviewIndex >= searchResults.length - 1 ? "已是最後一所" : "下一所 / 略過 →"}
              </button>
            </div>
          </div>

          {/* 視圖 A：逐校審核模式 (聚焦單一學校) */}
          {viewMode === "stepper" && currentSchool && (
            <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-2xs space-y-6">
              {/* 當前學校資訊列 */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="text-xl font-bold text-slate-950 m-0">
                      {currentSchool.schoolName}
                    </h3>
                    <span className="text-xs font-mono text-slate-400">
                      #{currentSchool.schoolCode}
                    </span>
                    {currentSchool.city && (
                      <span className="text-xs bg-slate-100 text-slate-600 px-2.5 py-0.5 rounded-full font-semibold">
                        {currentSchool.city}
                      </span>
                    )}
                    {reviewedCodes.has(currentSchool.schoolCode) && (
                      <span className="text-xs bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full font-bold">
                        ✓ 本次已審核發布
                      </span>
                    )}
                  </div>

                  {currentSchool.articleTitle ? (
                    <div className="text-xs text-slate-600 mt-2 flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-slate-800">匹配維基百科條目：</span>
                      <a
                        href={currentSchool.articleUrl || "#"}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#0071e3] font-bold hover:underline"
                      >
                        {currentSchool.articleTitle} ↗
                      </a>
                      <span
                        className={`text-[10px] px-2 py-0.2 rounded-full font-bold ${
                          currentSchool.matchConfidence === "high"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-sky-100 text-sky-800"
                        }`}
                      >
                        置信度: {currentSchool.matchConfidence}
                      </span>
                    </div>
                  ) : (
                    <div className="text-xs text-rose-600 mt-2 font-medium">
                      ✕ {currentSchool.matchReason || "未找到對應條目"}
                    </div>
                  )}
                </div>

                <div className="shrink-0">
                  <span
                    className={`text-xs px-3 py-1.5 rounded-full font-bold border ${
                      currentSchool.candidateImages.length > 0
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                        : "bg-slate-100 text-slate-600 border-slate-200"
                    }`}
                  >
                    {currentSchool.candidateImages.length > 0
                      ? `✓ 找到 ${currentSchool.candidateImages.length} 張候選照片`
                      : "⚪ 維基百科無照片"}
                  </span>
                </div>
              </div>

              {/* 維基百科候選照片展示區 */}
              <div className="space-y-3">
                <div className="text-xs font-bold text-slate-800 flex items-center justify-between">
                  <span>維基百科候選相片清單</span>
                  {currentSchool.candidateImages.length > 0 && (
                    <span className="text-[11px] text-slate-400 font-normal">
                      點擊「核准並發布」將自動同步發布至學校封面並跳至下一所
                    </span>
                  )}
                </div>

                {currentSchool.candidateImages.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {currentSchool.candidateImages.map((photo) => {
                      const isEligible = photo.eligibilityStatus === "eligible";
                      const isPending = photo.eligibilityStatus === "pending";
                      const isKeyLoading = importingKey === `${currentSchool.schoolCode}-${photo.fileName}`;

                      return (
                        <div
                          key={photo.fileName}
                          className={`p-4 rounded-xl border flex flex-col justify-between transition ${
                            isEligible
                              ? "bg-white border-slate-200 hover:border-blue-400 shadow-2xs"
                              : "bg-slate-50/70 border-slate-200/70 opacity-80"
                          }`}
                        >
                          <div className="space-y-2.5">
                            {/* 照片預覽 */}
                            <div className="relative aspect-video rounded-lg overflow-hidden bg-slate-100 border border-slate-200">
                              <img
                                src={photo.thumbnailUrl}
                                alt={photo.description || photo.fileName}
                                className="w-full h-full object-cover"
                                loading="lazy"
                              />
                              {photo.isRecommendedCover && (
                                <span className="absolute top-2 left-2 bg-[#0071e3] text-white text-[10px] font-bold px-2.5 py-0.5 rounded-full shadow-xs">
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
                          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
                            {isEligible ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleImportPhoto(
                                      currentSchool.schoolCode,
                                      photo,
                                      false,
                                      currentSchool.articleUrl || ""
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
                                      currentSchool.schoolCode,
                                      photo,
                                      true,
                                      currentSchool.articleUrl || ""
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
                  <div className="py-6 text-center text-slate-500 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200">
                    維基百科條目未收錄合適的校園實景相片。請使用下方專屬欄位直接上傳此校相片。
                  </div>
                )}
              </div>

              {/* 專屬即時上傳欄位 (留一個欄位讓使用者直接上傳) */}
              <div className="mt-6 pt-5 border-t border-slate-200/90 rounded-2xl bg-slate-50/70 p-5 space-y-4 border">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 m-0 flex items-center gap-1.5">
                      <span>📤</span>
                      <span>沒有滿意的照片？直接為「{currentSchool.schoolName}」上傳相片</span>
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5 mb-0">
                      支援拖曳、點擊選取檔案，或直接在頁面按下 <kbd className="px-1 py-0.5 bg-white border rounded text-[10px] font-mono">Cmd/Ctrl + V</kbd> 貼上剪貼簿相片。
                    </p>
                  </div>

                  <span className="text-[11px] font-mono text-slate-400">
                    鎖定代碼: {currentSchool.schoolCode}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* 左欄：檔案拖曳/上傳區 */}
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const f = e.dataTransfer.files[0];
                      if (f) processInlineFile(f);
                    }}
                    className="p-4 rounded-xl border-2 border-dashed border-slate-300 bg-white hover:border-blue-400 hover:bg-blue-50/20 transition flex flex-col justify-center items-center text-center space-y-2 cursor-pointer"
                    onClick={() => inlineFileInputRef.current?.click()}
                  >
                    <input
                      ref={inlineFileInputRef}
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/webp,image/avif,.jpg,.jpeg,.png,.webp,.avif"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) processInlineFile(f);
                      }}
                      className="hidden"
                    />

                    {inlinePreviewUrl ? (
                      <div className="w-full flex items-center gap-3 text-left">
                        <img
                          src={inlinePreviewUrl}
                          alt="上傳預覽"
                          className="w-20 h-14 object-cover rounded-lg border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0 flex-1 text-xs">
                          <span className="font-bold text-slate-800 block truncate">{inlineFile?.name}</span>
                          <span className="text-[11px] text-slate-500">
                            {((inlineFile?.size || 0) / 1024).toFixed(1)} KB · 準備上傳
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (inlinePreviewUrl) URL.revokeObjectURL(inlinePreviewUrl);
                            setInlineFile(null);
                            setInlinePreviewUrl(null);
                            if (inlineFileInputRef.current) inlineFileInputRef.current.value = "";
                          }}
                          className="text-xs text-slate-400 hover:text-rose-600 px-2 py-1"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="w-9 h-9 rounded-full bg-blue-50 text-[#0071e3] flex items-center justify-center font-bold text-lg">
                          ＋
                        </div>
                        <div className="text-xs text-slate-700">
                          <strong className="text-[#0071e3]">點擊選擇相片</strong> 或拖曳檔案到此處
                        </div>
                        <div className="text-[10px] text-slate-400">
                          支援 JPEG / PNG / WebP（最大 5MB）· 可直接按 Cmd/Ctrl + V 貼上
                        </div>
                      </>
                    )}
                  </div>

                  {/* 右欄：作者與授權條款資訊 */}
                  <div className="space-y-2.5 text-xs">
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        相片作者 / 拍攝者：
                      </label>
                      <input
                        type="text"
                        value={inlineAuthorName}
                        onChange={(e) => setInlineAuthorName(e.target.value)}
                        placeholder="例如：學校官方、個人攝影師姓名"
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-700 block mb-1">
                        授權條款依據：
                      </label>
                      <select
                        value={inlineLicense}
                        onChange={(e) => setInlineLicense(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                      >
                        <option value="學校官方公開／JSHS 授權">學校官方公開／JSHS 授權</option>
                        <option value="CC BY-SA 4.0">CC BY-SA 4.0（創用 CC 姓名標示-相同方式分享）</option>
                        <option value="CC BY 4.0">CC BY 4.0（創用 CC 姓名標示）</option>
                        <option value="CC0 1.0 Universal">CC0 1.0 Universal（公共領域貢獻）</option>
                        <option value="創作者同意使用">創作者授權本站使用</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-medium text-slate-500 block mb-1">
                        佐證或來源網址（選填）：
                      </label>
                      <input
                        type="url"
                        value={inlineSourceUrl}
                        onChange={(e) => setInlineSourceUrl(e.target.value)}
                        placeholder="https://..."
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-600"
                      />
                    </div>
                  </div>
                </div>

                {/* 提交按鈕 */}
                <div className="pt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    disabled={!inlineFile || isInlineUploading}
                    onClick={() => handleInlineUpload(currentSchool.schoolCode, currentSchool.schoolName, false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition cursor-pointer disabled:opacity-40"
                  >
                    {isInlineUploading ? "上傳中..." : "存為待審草稿"}
                  </button>

                  <button
                    type="button"
                    disabled={!inlineFile || isInlineUploading}
                    onClick={() => handleInlineUpload(currentSchool.schoolCode, currentSchool.schoolName, true)}
                    className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-xs cursor-pointer disabled:opacity-40"
                    style={{ backgroundColor: "#0071e3", color: "#ffffff" }}
                  >
                    {isInlineUploading ? "上傳並發布中..." : "🚀 上傳並發布此校相片"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 視圖 B：全覽清單模式 */}
          {viewMode === "list" && (
            <div className="space-y-4">
              {searchResults.map((result) => {
                const hasPhotos = result.candidateImages.length > 0;

                return (
                  <div
                    key={result.schoolCode}
                    className="rounded-2xl bg-white border border-slate-200/90 p-5 shadow-2xs space-y-4"
                  >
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
                          {reviewedCodes.has(result.schoolCode) && (
                            <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold">
                              ✓ 已處理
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
                          </div>
                        ) : (
                          <div className="text-xs text-rose-600 mt-1 font-medium">
                            ✕ {result.matchReason || "未匹配"}
                          </div>
                        )}
                      </div>

                      <span
                        className={`text-xs px-3 py-1 rounded-full font-bold border ${
                          hasPhotos
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-slate-100 text-slate-600 border-slate-200"
                        }`}
                      >
                        {hasPhotos ? `${result.candidateImages.length} 張候選照片` : "無照片"}
                      </span>
                    </div>

                    {hasPhotos && (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {result.candidateImages.map((photo) => {
                          const isEligible = photo.eligibilityStatus === "eligible";
                          const isKeyLoading = importingKey === `${result.schoolCode}-${photo.fileName}`;

                          return (
                            <div key={photo.fileName} className="p-3 rounded-xl border border-slate-200 bg-white space-y-2">
                              <div className="aspect-video rounded-lg overflow-hidden bg-slate-100">
                                <img src={photo.thumbnailUrl} alt={photo.fileName} className="w-full h-full object-cover" />
                              </div>
                              <div className="text-xs font-bold truncate">{photo.fileName}</div>
                              <div className="text-[11px] text-slate-500">
                                作者：{photo.author} · {photo.licenseName}
                              </div>
                              {isEligible && (
                                <div className="pt-2 flex items-center gap-2 border-t border-slate-100">
                                  <button
                                    type="button"
                                    onClick={() => handleImportPhoto(result.schoolCode, photo, true, result.articleUrl || "")}
                                    disabled={isKeyLoading}
                                    className="w-full py-1.5 rounded-lg text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed]"
                                    style={{ backgroundColor: "#0071e3", color: "#ffffff" }}
                                  >
                                    🚀 核准並發布
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
