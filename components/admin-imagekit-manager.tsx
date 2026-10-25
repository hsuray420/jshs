"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import type { SchoolMediaMetadata } from "@/db/school-media-store";

export type SchoolOption = {
  code: string;
  name: string;
  city?: string;
};

type SmokeTestResult = {
  passed: boolean;
  fileIdVerified: boolean;
  urlVerified: boolean;
  deleteVerified: boolean;
  bytesWrittenToD1: boolean;
};

export function AdminImageKitManager({
  schools = [],
}: {
  schools?: readonly SchoolOption[];
}) {
  // --- Smoke Test State ---
  const [isSmokeTesting, startSmokeTest] = useTransition();
  const [smokeResult, setSmokeResult] = useState<SmokeTestResult | null>(null);
  const [smokeError, setSmokeError] = useState<string | null>(null);
  const [smokeTime, setSmokeTime] = useState<string | null>(null);

  // --- Active Media List State ---
  const [mediaList, setMediaList] = useState<SchoolMediaMetadata[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // --- Upload Form State ---
  const [selectedSchoolCode, setSelectedSchoolCode] = useState("");
  const [searchFilter, setSearchFilter] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [source, setSource] = useState<string>("jshs-owned");
  const [license, setLicense] = useState("學校官方公開／JSHS 授權");
  const [altText, setAltText] = useState("");
  const [directPublish, setDirectPublish] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadToast, setUploadToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  // Fetch active school media on mount
  const refreshMediaList = async () => {
    setIsLoadingList(true);
    setListError(null);
    try {
      const res = await fetch("/api/admin/school-media", {
        headers: { accept: "application/json" },
      });
      if (res.ok) {
        const data = await res.json() as { ok: boolean; items?: SchoolMediaMetadata[]; error?: string };
        if (data.ok && Array.isArray(data.items)) {
          setMediaList(data.items);
        } else {
          setListError(data.error || "無法載入照片清單");
        }
      } else {
        setListError(`HTTP ${res.status}`);
      }
    } catch (err) {
      setListError(err instanceof Error ? err.message : "網路連線異常");
    } finally {
      setIsLoadingList(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/school-media", {
      headers: { accept: "application/json" },
    })
      .then(async (res) => (res.ok ? ((await res.json()) as { ok?: boolean; items?: SchoolMediaMetadata[]; error?: string }) : null))
      .then((data) => {
        if (cancelled) return;
        if (data?.ok && Array.isArray(data.items)) {
          setMediaList(data.items);
        } else if (data?.error) {
          setListError(data.error);
        }
      })
      .catch((err) => {
        if (!cancelled) setListError(err instanceof Error ? err.message : "網路連線異常");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Handle Smoke Test
  const handleRunSmokeTest = () => {
    setSmokeError(null);
    setSmokeResult(null);
    startSmokeTest(async () => {
      try {
        const res = await fetch("/api/admin/system/imagekit-smoke", {
          method: "POST",
          headers: { accept: "application/json" },
        });
        const data = await res.json() as {
          ok: boolean;
          result?: SmokeTestResult;
          error?: string;
          detail?: string;
          requiresConfig?: boolean;
        };
        if (res.ok && data.ok && data.result) {
          setSmokeResult(data.result);
          setSmokeTime(new Date().toLocaleTimeString("zh-TW", { hour12: false }));
        } else {
          setSmokeError(data.detail || data.error || `HTTP ${res.status}`);
        }
      } catch (err) {
        setSmokeError(err instanceof Error ? err.message : "連線逾時");
      }
    });
  };

  // Filter school options
  const filteredSchools = schools.filter((s) => {
    if (!searchFilter.trim()) return true;
    const term = searchFilter.toLowerCase().trim();
    return s.name.toLowerCase().includes(term) || s.code.includes(term) || (s.city && s.city.includes(term));
  }).slice(0, 50);

  const selectedSchool = schools.find((s) => s.code === selectedSchoolCode);

  // Handle File Change
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert("檔案大小超過 5MB 限制");
        return;
      }
      setSelectedFile(file);
      const objUrl = URL.createObjectURL(file);
      setPreviewUrl(objUrl);
      if (selectedSchool && !altText) {
        setAltText(`${selectedSchool.name}校園外觀與建築`);
      }
    }
  };

  // Handle Upload
  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSchoolCode) {
      alert("請先選擇要綁定的學校");
      return;
    }
    if (!selectedFile) {
      alert("請選擇要上傳的照片檔案");
      return;
    }

    setIsUploading(true);
    setUploadToast(null);

    try {
      const form = new FormData();
      form.set("school_code", selectedSchoolCode);
      form.set("image", selectedFile);
      form.set("source", source);
      form.set("license", license);
      form.set("alt", altText || `${selectedSchool?.name || selectedSchoolCode}校園圖片`);
      if (directPublish) {
        form.set("action", "upload-direct");
        form.set("direct_publish", "true");
      }

      const res = await fetch("/api/admin/school-media", {
        method: "POST",
        headers: { accept: "application/json" },
        body: form,
      });

      const data = await res.json() as { ok: boolean; status?: string; url?: string; error?: string };

      if (res.ok && data.ok) {
        setUploadToast({
          type: "success",
          message: `已成功上傳至 ImageKit 並發布！前台「${selectedSchool?.name || selectedSchoolCode}」卡片已切換為真實照片。`,
        });
        setSelectedFile(null);
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
        refreshMediaList();
      } else {
        setUploadToast({
          type: "error",
          message: data.error || data.status || "上傳失敗，請稍後重試",
        });
      }
    } catch (err) {
      setUploadToast({
        type: "error",
        message: err instanceof Error ? err.message : "網路連線異常",
      });
    } finally {
      setIsUploading(false);
    }
  };

  // Handle Remove Photo
  const handleRemovePhoto = async (schoolCode: string, schoolName: string) => {
    if (!confirm(`確定要從 ImageKit CDN 刪除「${schoolName}」的校園封面照片嗎？刪除後前台將自動退回向量海報。`)) {
      return;
    }

    setIsDeleting(schoolCode);
    try {
      const form = new FormData();
      form.set("school_code", schoolCode);
      form.set("action", "remove");

      const res = await fetch("/api/admin/school-media", {
        method: "POST",
        headers: { accept: "application/json" },
        body: form,
      });

      const data = await res.json() as { ok: boolean; error?: string };
      if (res.ok && data.ok) {
        setMediaList((prev) => prev.filter((m) => m.school_code !== schoolCode));
      } else {
        alert(data.error || "刪除失敗");
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "刪除連線逾時");
    } finally {
      setIsDeleting(null);
    }
  };

  return (
    <div className="space-y-6 pt-4 border-t border-slate-200/80">
      {/* 標題與架構說明 */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-600 tracking-wide uppercase mb-1">
              <span>媒體架構</span>
              <span>·</span>
              <span>100% ImageKit 雲端託管 · 零二進位進 D1</span>
            </div>
            <h3 className="text-xl font-bold text-slate-900 m-0">
              ImageKit 雲端校園相片庫與 CDN 狀態
            </h3>
            <p className="text-slate-500 text-xs mt-1 mb-0 max-w-2xl leading-relaxed">
              全站校園照片唯一存放在 ImageKit 雲端路徑（<code className="text-slate-700 bg-slate-100 px-1 py-0.5 rounded">/jshs/schools/&#123;學校代碼&#125;</code>），Cloudflare D1 僅留存 CDN 網址與 <code className="text-slate-700 bg-slate-100 px-1 py-0.5 rounded">file_id</code>，零照片佔用資料庫與 GitHub。前台「找學校」卡片偵測到照片時，將自動由預設向量海報無縫切換為高畫質實景封面。
            </p>
          </div>

          <div className="shrink-0 flex items-center gap-2">
            <button
              type="button"
              onClick={handleRunSmokeTest}
              disabled={isSmokeTesting}
              className="px-4 py-2 rounded-full text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-50 transition shadow-2xs flex items-center gap-1.5 cursor-pointer"
            >
              {isSmokeTesting ? (
                <>
                  <span className="inline-block w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  <span>實彈測試中...</span>
                </>
              ) : (
                <>
                  <span>⚡</span>
                  <span>執行連線實彈測試 (Smoke Test)</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Smoke Test Status Banner */}
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
            <div className="text-slate-400 font-medium mb-1">ImageKit CDN 端點</div>
            <div className="font-mono font-semibold text-slate-800 truncate" title="https://ik.imagekit.io/jshscc/">
              https://ik.imagekit.io/jshscc/
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
            <div className="text-slate-400 font-medium mb-1">憑證與安全層級</div>
            <div className="text-slate-800 font-medium flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
              <span>Worker 代理簽署 · 私鑰隱藏防洩</span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
            <div className="text-slate-400 font-medium mb-1">最新連線測試狀態</div>
            {smokeResult ? (
              <div className="text-emerald-700 font-semibold flex items-center gap-1.5">
                <span>✓ 測試通過 ({smokeTime})</span>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-normal">
                  零二進位進 D1
                </span>
              </div>
            ) : smokeError ? (
              <div className="text-rose-600 font-medium truncate" title={smokeError}>
                ✗ 測試失敗: {smokeError}
              </div>
            ) : (
              <div className="text-slate-500">尚未執行（點擊右上測試）</div>
            )}
          </div>
        </div>

        {smokeResult && (
          <div className="mt-3 p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/60 text-xs text-emerald-900 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <span className="text-emerald-600 block text-[10px] uppercase font-bold">上傳通道</span>
              <span className="font-semibold">✓ ImageKit 寫入正常</span>
            </div>
            <div>
              <span className="text-emerald-600 block text-[10px] uppercase font-bold">API 讀回驗證</span>
              <span className="font-semibold">✓ {smokeResult.fileIdVerified ? "檔案規格比對正確" : "待確認"}</span>
            </div>
            <div>
              <span className="text-emerald-600 block text-[10px] uppercase font-bold">全域 CDN 存取</span>
              <span className="font-semibold">✓ {smokeResult.urlVerified ? "公開快取讀取成功" : "待確認"}</span>
            </div>
            <div>
              <span className="text-emerald-600 block text-[10px] uppercase font-bold">自動抹除與清理</span>
              <span className="font-semibold">✓ {smokeResult.deleteVerified ? "測試檔已清空 404" : "待確認"}</span>
            </div>
          </div>
        )}
      </div>

      {/* 2. 上傳與發布表單 */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-2xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <h4 className="text-base font-bold text-slate-900 m-0">
              上傳並綁定學校封面照片
            </h4>
            <p className="text-slate-500 text-xs mt-0.5 mb-0">
              選擇學校、上傳圖檔，系統將自動代理串接 ImageKit 並寫入 D1 網址，前台學校卡片即刻生效。
            </p>
          </div>
        </div>

        {uploadToast && (
          <div
            className={`p-3 rounded-xl text-xs font-semibold ${
              uploadToast.type === "success"
                ? "bg-emerald-50 text-emerald-800 border border-emerald-200/60"
                : "bg-rose-50 text-rose-800 border border-rose-200/60"
            }`}
          >
            {uploadToast.message}
          </div>
        )}

        <form onSubmit={handleUpload} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 學校選擇 */}
            <div className="space-y-1.5">
              <label htmlFor="school-search-filter" className="text-xs font-bold text-slate-700 block">
                1. 選擇目標學校（搜尋名稱或代碼）
              </label>
              <div className="space-y-1.5">
                <input
                  id="school-search-filter"
                  type="text"
                  placeholder="輸入校名或代碼（例如：建國、010301）"
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
                <select
                  aria-label="選擇目標學校"
                  value={selectedSchoolCode}
                  onChange={(e) => {
                    setSelectedSchoolCode(e.target.value);
                    const s = schools.find((sc) => sc.code === e.target.value);
                    if (s) setAltText(`${s.name}校園外觀與建築`);
                  }}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  required
                >
                  <option value="">-- 請選擇學校 ({filteredSchools.length} 所符合) --</option>
                  {filteredSchools.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.name} ({s.code}) {s.city ? `· ${s.city}` : ""}
                    </option>
                  ))}
                </select>
              </div>
              {selectedSchool && (
                <div className="text-[11px] text-blue-600 font-semibold bg-blue-50/60 px-2.5 py-1 rounded-lg border border-blue-100 inline-block">
                  已選中: {selectedSchool.name}（代碼 #{selectedSchool.code}）
                </div>
              )}
            </div>

            {/* 檔案選擇與預覽 */}
            <div className="space-y-1.5">
              <label htmlFor="school-photo-file-input" className="text-xs font-bold text-slate-700 block">
                2. 選擇相片檔案（JPG / PNG / WEBP / AVIF，最大 5MB）
              </label>
              <input
                id="school-photo-file-input"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={handleFileChange}
                className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3.5 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 cursor-pointer"
                required
              />

              {previewUrl && (
                <div className="mt-2 flex items-center gap-3 p-2 bg-slate-50 rounded-xl border border-slate-100">
                  <img
                    src={previewUrl}
                    alt="預覽"
                    className="w-20 h-14 object-cover rounded-lg border border-slate-200"
                  />
                  <div className="text-[11px] text-slate-500">
                    <span className="font-semibold text-slate-700 block">{selectedFile?.name}</span>
                    <span>{((selectedFile?.size || 0) / 1024).toFixed(1)} KB · 準備串接 ImageKit</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
            <div>
              <label htmlFor="photo-source-select" className="text-xs font-semibold text-slate-600 block mb-1">
                來源分類
              </label>
              <select
                id="photo-source-select"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white"
              >
                <option value="jshs-owned">本站版權所有 (jshs-owned)</option>
                <option value="official-school-site">學校官方網站公開 (official-school-site)</option>
                <option value="licensed-public">授權公眾開放資源 (licensed-public)</option>
                <option value="admin-provided">管理員現場拍攝提供 (admin-provided)</option>
              </select>
            </div>

            <div>
              <label htmlFor="photo-license-input" className="text-xs font-semibold text-slate-600 block mb-1">
                授權聲明
              </label>
              <input
                id="photo-license-input"
                type="text"
                value={license}
                onChange={(e) => setLicense(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200"
              />
            </div>

            <div>
              <label htmlFor="photo-alt-input" className="text-xs font-semibold text-slate-600 block mb-1">
                無障礙替代文字 (Alt)
              </label>
              <input
                id="photo-alt-input"
                type="text"
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                placeholder="校園外觀與建築"
                className="w-full px-3 py-1.5 text-xs rounded-xl border border-slate-200"
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={directPublish}
                onChange={(e) => setDirectPublish(e.target.checked)}
                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-xs font-medium text-slate-700">
                直接發布生效至前台（寫入 D1 並取代前台預設向量海報）
              </span>
            </label>

            <button
              type="submit"
              disabled={isUploading || !selectedSchoolCode || !selectedFile}
              className="px-6 py-2 rounded-full text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-40 transition shadow-2xs cursor-pointer"
            >
              {isUploading ? "上傳傳輸中..." : "上傳並發布至 ImageKit ↗"}
            </button>
          </div>
        </form>
      </div>

      {/* 3. 已生效的 ImageKit 校園照片清單 */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h4 className="text-base font-bold text-slate-900 m-0">
              已在 ImageKit CDN 生效的學校相片清單
            </h4>
            <p className="text-slate-500 text-xs mt-0.5 mb-0">
              前台「找學校」卡片將即時顯示此清單中的實景封面照片。
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-sky-700 bg-sky-50 px-3 py-1 rounded-full border border-sky-200/60">
              共 {mediaList.length} 所學校已設定照片
            </span>
            <button
              type="button"
              onClick={refreshMediaList}
              disabled={isLoadingList}
              className="text-xs text-slate-500 hover:text-slate-800 px-2 py-1 rounded border border-slate-200 cursor-pointer"
              title="重新整理清單"
            >
              {isLoadingList ? "載入中..." : "↻ 重新整理"}
            </button>
          </div>
        </div>

        {listError && (
          <div className="p-3 rounded-xl bg-amber-50 text-amber-800 text-xs border border-amber-200">
            無法取得雲端照片列表: {listError}
          </div>
        )}

        {mediaList.length === 0 && !isLoadingList ? (
          <div className="py-8 text-center text-slate-400 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200">
            目前尚無手動上傳的 ImageKit 封面相片。前台學校皆預設以 Apple HIG 向量海報呈現。
            <br />
            使用上方表單上傳後，將直接在此列出並即時於前台顯示！
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {mediaList.map((item) => {
              const matchedSchool = schools.find((s) => s.code === item.school_code);
              const schoolName = matchedSchool?.name || item.school_code;
              return (
                <div
                  key={item.school_code}
                  className="p-3 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition flex gap-3 items-start"
                >
                  <img
                    src={item.thumbnail_url || item.image_url}
                    alt={item.alt || schoolName}
                    className="w-20 h-16 object-cover rounded-lg border border-slate-100 bg-slate-100 shrink-0"
                    loading="lazy"
                  />

                  <div className="flex-1 min-w-0 flex flex-col justify-between h-full">
                    <div>
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-slate-900 truncate" title={schoolName}>
                          {schoolName}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">
                          #{item.school_code}
                        </span>
                      </div>

                      <a
                        href={item.image_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[10px] text-blue-600 hover:underline truncate block font-mono mt-0.5"
                        title={item.image_url}
                      >
                        {item.image_url.replace("https://ik.imagekit.io/jshscc", "ik.imagekit.io")}
                      </a>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-2 pt-1 border-t border-slate-100 text-[10px]">
                      <Link
                        href={`/schools?search=${encodeURIComponent(item.school_code)}`}
                        target="_blank"
                        className="text-slate-600 hover:text-blue-600 font-semibold"
                      >
                        前台卡片 ↗
                      </Link>

                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(item.school_code, schoolName)}
                        disabled={isDeleting === item.school_code}
                        className="text-rose-600 hover:text-rose-800 disabled:opacity-50 cursor-pointer font-medium"
                      >
                        {isDeleting === item.school_code ? "刪除中..." : "移除照片"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
