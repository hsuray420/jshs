"use client";

import { useState } from "react";
import type { SchoolOption } from "./admin-imagekit-manager";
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

  // Filter schools for search selection
  const selectableSchools = schools.filter((s) => {
    if (filterMissingOnly && schoolsWithImages.has(s.code)) return false;
    if (districtFilter !== "all" && s.districtId !== districtFilter && !s.district?.includes(districtFilter)) {
      return false;
    }
    if (keyword.trim()) {
      const term = keyword.trim().toLowerCase();
      if (!s.name.toLowerCase().includes(term) && !s.code.includes(term) && !s.city?.includes(term)) {
        return false;
      }
    }
    return true;
  });

  // Toggle selection
  const handleToggleCode = (code: string) => {
    setSelectedCodes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const handleSelectAllVisible = () => {
    const visibleCodes = selectableSchools.slice(0, 15).map((s) => s.code);
    setSelectedCodes(visibleCodes);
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="text-[11px] font-bold text-slate-700 block mb-1">
              快速快篩模式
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
                🟠 僅無照片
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
                全部
              </button>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-700 block mb-1">
              就學區篩選
            </label>
            <select
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
            >
              <option value="all">全臺 15 就學區</option>
              <option value="keelung">基隆區</option>
              <option value="tp-nb">基北區</option>
              <option value="taoyuan-lienchiang">桃連區</option>
              <option value="hsinchu-miaoli">竹苗區</option>
              <option value="taichung">中投區</option>
              <option value="changhua">彰化區</option>
              <option value="yunlin">雲林區</option>
              <option value="chiayi">嘉義區</option>
              <option value="tainan">臺南區</option>
              <option value="kaohsiung">高雄區</option>
              <option value="pingtung">屏東區</option>
              <option value="yilan">宜蘭區</option>
              <option value="hualien">花蓮區</option>
              <option value="taitung">臺東區</option>
              <option value="penghu">澎湖區</option>
              <option value="kinmen">金門區</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-700 block mb-1">
              搜尋關鍵字
            </label>
            <input
              type="text"
              placeholder="校名、代碼或縣市..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={handleSelectAllVisible}
              className="flex-1 py-1.5 px-3 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 cursor-pointer h-[34px]"
            >
              勾選前 15 所
            </button>
            {selectedCodes.length > 0 && (
              <button
                type="button"
                onClick={handleClearSelection}
                className="py-1.5 px-3 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer h-[34px]"
              >
                清除勾選
              </button>
            )}
          </div>
        </div>

        {/* 學校清單可勾選網格 */}
        <div className="space-y-1 pt-2">
          <div className="text-[11px] text-slate-500 font-medium flex items-center justify-between">
            <span>
              符合條件學校 ({selectableSchools.length} 所) · 已選定 {selectedCodes.length} 所
            </span>
            <span className="text-slate-400">點擊卡片即可快速勾選或取消</span>
          </div>

          <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 p-2 bg-slate-50/50 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5">
            {selectableSchools.slice(0, 90).map((s) => {
              const isChecked = selectedCodes.includes(s.code);
              const hasImg = schoolsWithImages.has(s.code);

              return (
                <button
                  key={s.code}
                  type="button"
                  onClick={() => handleToggleCode(s.code)}
                  className={`text-left p-2 rounded-lg text-xs transition flex items-center justify-between gap-1.5 cursor-pointer border ${
                    isChecked
                      ? "bg-blue-50 border-blue-400 text-blue-950 font-bold"
                      : "bg-white hover:bg-slate-100/80 border-slate-200 text-slate-700"
                  }`}
                >
                  <div className="min-w-0 flex items-center gap-1.5">
                    <span className="text-[11px]">{isChecked ? "☑" : "☐"}</span>
                    <span className="truncate">{s.name}</span>
                  </div>
                  <span
                    className={`text-[9px] px-1.5 py-0.2 rounded font-bold shrink-0 ${
                      hasImg
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {hasImg ? "已有" : "無圖"}
                  </span>
                </button>
              );
            })}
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
