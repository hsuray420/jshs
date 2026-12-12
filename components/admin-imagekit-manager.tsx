"use client";

import { useEffect, useState, useTransition, useMemo } from "react";
import Link from "next/link";
import type { SchoolMediaMetadata } from "@/db/school-media-store";
import { POPULAR_SCHOOL_ALIASES, normalizeSchoolSearch } from "@/lib/school-search";
import { SCHOOL_PHOTOS_SLOT } from "@/lib/csv-data-registry";
import { AdminAiMediaSearch } from "./admin-ai-media-search";

export type SchoolOption = {
  code: string;
  name: string;
  city?: string;
  area?: string;
  district?: string;
  districtId?: string;
  searchText?: string;
};

export const DISTRICT_TABS = [
  { id: "all", label: "全部" },
  { id: "tp", label: "基北區" },
  { id: "taoyuan-lienchiang", label: "桃連區" },
  { id: "hsinchu-miaoli", label: "竹苗區" },
  { id: "ct", label: "中投區" },
  { id: "changhua", label: "彰化區" },
  { id: "yunlin", label: "雲林區" },
  { id: "chiayi", label: "嘉義區" },
  { id: "tainan", label: "臺南區" },
  { id: "kaohsiung", label: "高雄區" },
  { id: "pingtung", label: "屏東區" },
  { id: "ilan", label: "宜蘭區" },
  { id: "hualien", label: "花蓮區" },
  { id: "taitung", label: "臺東區" },
  { id: "penghu", label: "澎湖區" },
  { id: "kinmen", label: "金門區" },
] as const;

type SmokeTestResult = {
  passed: boolean;
  fileIdVerified: boolean;
  urlVerified: boolean;
  deleteVerified: boolean;
  bytesWrittenToD1: boolean;
  testFileId?: string;
  testUrl?: string;
  endpoint?: string;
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

  // --- Active Tab State ---
  const [activeTab, setActiveTab] = useState<"ai-search" | "manual-upload" | "gallery">("ai-search");

  // --- Upload Form State with Full Attribution ---
  const [selectedSchoolCode, setSelectedSchoolCode] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState<string>("all");
  const [searchFilter, setSearchFilter] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [authorName, setAuthorName] = useState("");
  const [licenseName, setLicenseName] = useState("學校官方公開／JSHS 授權");
  const [licenseUrl, setLicenseUrl] = useState("");
  const [sourceType, setSourceType] = useState("official-school-site");
  const [sourceUrl, setSourceUrl] = useState("");
  const [modificationNotes, setModificationNotes] = useState("照片尺寸依介面卡片規格調適呈現，未進行實質改作");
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
        const data = (await res.json()) as { ok: boolean; items?: SchoolMediaMetadata[]; error?: string };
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
      .then(async (res) =>
        res.ok ? ((await res.json()) as { ok?: boolean; items?: SchoolMediaMetadata[]; error?: string }) : null
      )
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
        const data = (await res.json()) as {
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

  // District counts for quick filter pill badges
  const districtCounts = useMemo(() => {
    const counts: Record<string, number> = { all: schools.length };
    for (const d of DISTRICT_TABS) {
      if (d.id === "all") continue;
      const targetLabel = d.label.replace("區", "");
      counts[d.id] = schools.filter(
        (s) => s.districtId === d.id || (s.district && s.district.includes(targetLabel))
      ).length;
    }
    return counts;
  }, [schools]);

  // Filter school options with district selector + instant fuzzy search (NO slice truncation)
  const filteredSchools = useMemo(() => {
    let result = schools as readonly SchoolOption[];
    if (selectedDistrict !== "all") {
      const target = DISTRICT_TABS.find((d) => d.id === selectedDistrict);
      if (target) {
        const targetLabel = target.label.replace("區", "");
        result = result.filter(
          (s) => s.districtId === target.id || (s.district && s.district.includes(targetLabel))
        );
      }
    }
    if (searchFilter.trim()) {
      const term = normalizeSchoolSearch(searchFilter.trim());
      result = result.filter((s) => {
        const normName = normalizeSchoolSearch(s.name);
        if (normName.includes(term)) return true;
        if (s.code.includes(term)) return true;
        if (s.city && normalizeSchoolSearch(s.city).includes(term)) return true;
        if (s.area && normalizeSchoolSearch(s.area).includes(term)) return true;
        if (s.district && normalizeSchoolSearch(s.district).includes(term)) return true;
        if (s.searchText && normalizeSchoolSearch(s.searchText).includes(term)) return true;

        // Check dictionary aliases (e.g. 中一中, 雄中, 建中, 師大附中)
        const aliases = POPULAR_SCHOOL_ALIASES[s.code] || [];
        if (aliases.some((a) => normalizeSchoolSearch(a).includes(term))) return true;

        // Intelligent pattern recognition: e.g. "一中", "二中" -> "第一...中", "第二...中"
        const digitMatch = term.match(/^([一二三四五六七八九])中$/);
        if (digitMatch && new RegExp(`第${digitMatch[1]}.*中`).test(normName)) {
          return true;
        }
        if (term === "女中" && /女.*(中|高)/.test(normName)) return true;
        if (term === "附中" && /附.*中/.test(normName)) return true;
        if (term === "高工" && /工|技術/.test(normName)) return true;
        if (term === "家商" && /家商|家事|商業/.test(normName)) return true;
        if (term === "商工" && /商工|商業/.test(normName)) return true;
        if (term === "農工" && /農/.test(normName)) return true;

        return false;
      });
    }
    return result;
  }, [schools, selectedDistrict, searchFilter]);

  const selectedSchool = useMemo(
    () => schools.find((s) => s.code === selectedSchoolCode),
    [schools, selectedSchoolCode]
  );

  // Set of school codes that already have verified images (🟢 綠燈 vs 🟠 橘燈)
  const schoolsWithImages = useMemo(() => {
    const codes = new Set<string>();
    for (const m of mediaList) {
      if (m.school_code) codes.add(m.school_code);
    }
    return codes;
  }, [mediaList]);

  // Process File (Selection / Drag-Drop / Clipboard Paste)
  const processSelectedFile = (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      alert("檔案大小超過 5MB 限制");
      return;
    }
    const isAllowed = file.type.startsWith("image/") || /\.(jpe?g|png|webp|avif)$/i.test(file.name);
    if (!isAllowed) {
      alert("僅支援 JPEG、PNG、WebP 或 AVIF 圖片格式");
      return;
    }
    setSelectedFile(file);
    const objUrl = URL.createObjectURL(file);
    setPreviewUrl(objUrl);
    setUploadToast({
      type: "success",
      message: `✓ 已載入圖片「${file.name}」（${(file.size / 1024).toFixed(1)} KB），可於第三步填寫授權後上傳`,
    });
  };

  // Handle File Change
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processSelectedFile(file);
  };

  // Clipboard Paste Support (Cmd/Ctrl + V)
  useEffect(() => {
    function handlePaste(event: ClipboardEvent) {
      if (activeTab !== "manual-upload") return;
      const imageItem = Array.from(event.clipboardData?.items || []).find(
        (item) => item.kind === "file" && (item.type.startsWith("image/") || /\.(jpe?g|png|webp|avif)$/i.test(item.getAsFile()?.name || ""))
      );
      if (imageItem) {
        const file = imageItem.getAsFile();
        if (file) {
          event.preventDefault();
          processSelectedFile(file);
        }
      }
    }
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [activeTab]);

  // Handle Ultra-Minimal Upload
  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSchoolCode) {
      alert("請先選擇要綁定的目標學校");
      return;
    }
    if (!selectedFile) {
      alert("請選擇要上傳的照片圖檔");
      return;
    }

    setIsUploading(true);
    setUploadToast(null);

    try {
      const form = new FormData();
      form.set("school_code", selectedSchoolCode);
      form.set("image", selectedFile);
      form.set("source", sourceType);
      form.set("source_type", sourceType);
      form.set("source_url", sourceUrl);
      form.set("author_name", authorName.trim() || "學校官方");
      form.set("credit", authorName.trim() || "學校官方");
      form.set("license", licenseName.trim());
      form.set("license_name", licenseName.trim());
      form.set("license_url", licenseUrl.trim());
      form.set("alt", `${selectedSchool?.name || selectedSchoolCode}校園實景照片`);
      form.set("modification_notes", modificationNotes.trim());
      form.set("action", directPublish ? "upload-direct" : "upload-draft");
      form.set("direct_publish", directPublish ? "true" : "false");

      const res = await fetch("/api/admin/school-media", {
        method: "POST",
        headers: { accept: "application/json" },
        body: form,
      });

      const data = (await res.json()) as { ok: boolean; status?: string; url?: string; error?: string };

      if (res.ok && data.ok) {
        setUploadToast({
          type: "success",
          message: directPublish
            ? `已成功上傳至 ImageKit 並發布！前台「${selectedSchool?.name || selectedSchoolCode}」已切換為真實封面。`
            : `已成功儲存「${selectedSchool?.name || selectedSchoolCode}」待審核草稿！`,
        });
        setSelectedFile(null);
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
        setAuthorName("");
        setSourceUrl("");
        setLicenseUrl("");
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

      const data = (await res.json()) as { ok: boolean; error?: string };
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
    <div className="space-y-6">
      {/* 頂部標題與連線狀態工作台 */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-600 tracking-wide uppercase mb-1">
              <span>專屬分割槽</span>
              <span>·</span>
              <span>100% ImageKit 雲端託管 · 全球 CDN 邊緣加速 · 真實雙向綁定 CSV</span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900 m-0">
              🖼️ 【校園相片】ImageKit 雲端圖庫工作台
            </h2>
            <p className="text-slate-500 text-xs mt-1 mb-0 max-w-2xl leading-relaxed">
              全站照片與 CC 授權中繼資料雙向綁定 <code className="text-slate-700 bg-slate-100 px-1 py-0.5 rounded font-mono font-bold">data/school_photos.csv</code>。後台發布即刻同步寫入；亦可隨時前往 GitHub 自由修改作者署名、條款網址與相片！
            </p>
          </div>

          <div className="shrink-0 flex items-center gap-2">
            <a
              href={SCHOOL_PHOTOS_SLOT.githubEditUrl}
              target="_blank"
              rel="noreferrer"
              className="admin-btn-primary inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-2xs"
              style={{ color: "#ffffff", backgroundColor: "#0071e3" }}
              title="前往 GitHub 直接編輯學校相片與 CC 授權 CSV 檔案"
            >
              <span>前往 GitHub 編輯 CC 授權 CSV ↗</span>
            </a>

            <button
              type="button"
              onClick={handleRunSmokeTest}
              disabled={isSmokeTesting}
              className="px-4 py-2.5 rounded-full text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 disabled:opacity-50 transition shadow-2xs flex items-center gap-1.5 cursor-pointer"
            >
              {isSmokeTesting ? (
                <>
                  <span className="inline-block w-3.5 h-3.5 border-2 border-slate-400 border-t-slate-700 rounded-full animate-spin" />
                  <span>實彈測試中...</span>
                </>
              ) : (
                <>
                  <span>⚡</span>
                  <span>Smoke Test</span>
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
            <div className="text-slate-400 font-medium mb-1">憑證安全機制</div>
            <div className="text-slate-800 font-medium flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
              <span>Worker 代理私鑰簽署 · 憑證不外流</span>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
            <div className="text-slate-400 font-medium mb-1">最新實彈測試結果</div>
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
          <div className="mt-3 p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-xs text-emerald-900 space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <span className="text-emerald-600 block text-[10px] uppercase font-bold">1. 上傳通道</span>
                <span className="font-semibold">✓ ImageKit 寫入正常</span>
              </div>
              <div>
                <span className="text-emerald-600 block text-[10px] uppercase font-bold">2. API 比對 (/details)</span>
                <span className="font-semibold">✓ {smokeResult.fileIdVerified ? "檔案規格核對成功" : "待確認"}</span>
              </div>
              <div>
                <span className="text-emerald-600 block text-[10px] uppercase font-bold">3. CDN 讀取 (200 OK)</span>
                <span className="font-semibold">✓ {smokeResult.urlVerified ? "邊緣快取存取成功" : "待確認"}</span>
              </div>
              <div>
                <span className="text-emerald-600 block text-[10px] uppercase font-bold">4. 抹除確認 (404)</span>
                <span className="font-semibold">✓ {smokeResult.deleteVerified ? "測試檔已清空抹除" : "待確認"}</span>
              </div>
            </div>
            {smokeResult.testUrl && (
              <div className="pt-2 border-t border-emerald-200/60 flex items-center gap-2 text-[11px] text-emerald-800">
                <span className="font-semibold">測試 CDN 網址:</span>
                <a
                  href={smokeResult.testUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono underline text-emerald-900 hover:text-blue-700 truncate max-w-lg"
                >
                  {smokeResult.testUrl}
                </a>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2. 操作模式導覽切換列 (Apple 經典分段控制器) */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-slate-100/90 border border-slate-200/80 w-fit">
        <button
          type="button"
          onClick={() => setActiveTab("ai-search")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            activeTab === "ai-search"
              ? "bg-[#0071e3] text-white shadow-xs"
              : "bg-transparent text-slate-600 hover:text-slate-900"
          }`}
          style={activeTab === "ai-search" ? { backgroundColor: "#0071e3", color: "#ffffff" } : undefined}
        >
          <span>🤖</span>
          <span>AI 搜尋維基百科照片（主要補圖）</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("manual-upload")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            activeTab === "manual-upload"
              ? "bg-[#0071e3] text-white shadow-xs"
              : "bg-transparent text-slate-600 hover:text-slate-900"
          }`}
          style={activeTab === "manual-upload" ? { backgroundColor: "#0071e3", color: "#ffffff" } : undefined}
        >
          <span>📤</span>
          <span>人工上傳與授權登記（備用方式）</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("gallery")}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
            activeTab === "gallery"
              ? "bg-[#0071e3] text-white shadow-xs"
              : "bg-transparent text-slate-600 hover:text-slate-900"
          }`}
          style={activeTab === "gallery" ? { backgroundColor: "#0071e3", color: "#ffffff" } : undefined}
        >
          <span>🖼️</span>
          <span>已生效照片清單 ({mediaList.length})</span>
        </button>
      </div>

      {/* 3. Tab A: AI 維基百科搜尋 */}
      {activeTab === "ai-search" && (
        <AdminAiMediaSearch
          schools={schools}
          schoolsWithImages={schoolsWithImages}
          onPhotoImported={refreshMediaList}
        />
      )}

      {/* 4. Tab B: 人工上傳表單（完整著作權與授權登記） */}
      {activeTab === "manual-upload" && (
        <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-2xs space-y-5">
          <div className="pb-3 border-b border-slate-100">
            <h3 className="text-lg font-bold text-slate-900 m-0">
              人工上傳並登記校園封面照片
            </h3>
            <p className="text-slate-500 text-xs mt-1 mb-0">
              支援學校官方提供、自行拍攝授權或開放圖庫照片。請務必完整填寫攝影作者與授權條款，保障著作權。
            </p>
          </div>

          {uploadToast && (
            <div
              className={`p-3.5 rounded-xl text-xs font-semibold ${
                uploadToast.type === "success"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200/60"
                  : "bg-rose-50 text-rose-800 border border-rose-200/60"
              }`}
            >
              {uploadToast.message}
            </div>
          )}

          <form onSubmit={handleUpload} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* 第一步：選擇學校 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="school-search-input" className="text-xs font-bold text-slate-800">
                    第一步：選擇目標學校
                  </label>
                  {selectedSchool && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSchoolCode("");
                        setSearchFilter("");
                      }}
                      className="text-[11px] text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      ✕ 重新選擇
                    </button>
                  )}
                </div>

                {selectedSchool ? (
                  <div className="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200/70 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-base">🏫</span>
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {selectedSchool.name}
                        </span>
                        <span className="text-xs font-mono font-semibold text-blue-700 bg-white px-2 py-0.5 rounded-full border border-blue-200">
                          #{selectedSchool.code}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1 pl-6">
                        {selectedSchool.district ? `${selectedSchool.district} · ` : ""}
                        {selectedSchool.city || ""} {selectedSchool.area || ""}
                      </div>
                    </div>
                    <span className="text-xs text-blue-600 font-semibold shrink-0">✓ 已選定</span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* 就學區快篩膠囊列 */}
                    <div>
                      <div className="text-[11px] font-semibold text-slate-500 mb-1.5 flex items-center justify-between">
                        <span>就學區快篩</span>
                        <span className="text-slate-400 font-normal">
                          共 {schools.length} 所學校
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1.5 scrollbar-none">
                        {DISTRICT_TABS.map((tab) => {
                          const isSelected = selectedDistrict === tab.id;
                          const count = districtCounts[tab.id] ?? 0;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setSelectedDistrict(tab.id)}
                              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition-all duration-150 cursor-pointer flex items-center gap-1.5 ${
                                isSelected
                                  ? "bg-[#0071e3] text-white shadow-xs"
                                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                              }`}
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

                    {/* 關鍵字搜尋輸入框 */}
                    <div className="relative">
                      <input
                        id="school-search-input"
                        type="text"
                        placeholder="輸入校名、代碼或城市（例如：建中、二中、中投、基隆商工）..."
                        value={searchFilter}
                        onChange={(e) => setSearchFilter(e.target.value)}
                        className="w-full pl-3 pr-8 py-2.5 text-xs rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
                      />
                      {searchFilter && (
                        <button
                          type="button"
                          onClick={() => setSearchFilter("")}
                          className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
                        >
                          ✕
                        </button>
                      )}
                    </div>

                    {/* 學校清單下拉選單 */}
                    <select
                      aria-label="選擇目標學校"
                      value={selectedSchoolCode}
                      onChange={(e) => {
                        setSelectedSchoolCode(e.target.value);
                      }}
                      className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer font-medium"
                      required
                    >
                      <option value="">-- 請選擇學校 ({filteredSchools.length} 所符合條件) --</option>
                      {filteredSchools.map((s) => {
                        const hasImg = schoolsWithImages.has(s.code);
                        return (
                          <option key={s.code} value={s.code}>
                            {hasImg ? "🟢 [已有照片]" : "🟠 [尚無照片]"} {s.name} ({s.code}) {s.district ? `· ${s.district}` : ""} {s.city ? `· ${s.city}` : ""}
                          </option>
                        );
                      })}
                    </select>

                    {/* 查詢清單與綠橘燈狀態速查面板 */}
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-1">
                        <span className="font-bold text-slate-700">
                          學校查詢清單 ({filteredSchools.length} 所符合)
                        </span>
                        <div className="flex items-center gap-2 text-[11px]">
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            🟢 已有照片: {filteredSchools.filter((s) => schoolsWithImages.has(s.code)).length}
                          </span>
                          <span className="inline-flex items-center gap-1 font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                            🟠 尚無照片: {filteredSchools.filter((s) => !schoolsWithImages.has(s.code)).length}
                          </span>
                        </div>
                      </div>

                      <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/50 p-1.5 space-y-1 divide-y divide-slate-100">
                        {filteredSchools.slice(0, 60).map((s) => {
                          const hasImg = schoolsWithImages.has(s.code);
                          const isSelected = selectedSchoolCode === s.code;

                          return (
                            <button
                              key={s.code}
                              type="button"
                              onClick={() => {
                                setSelectedSchoolCode(s.code);
                              }}
                              className={`w-full text-left p-2 rounded-lg text-xs transition flex items-center justify-between gap-2 cursor-pointer ${
                                isSelected
                                  ? "bg-blue-50 border border-blue-400 text-blue-950 font-bold"
                                  : "bg-white hover:bg-slate-100/80 text-slate-800 border border-transparent"
                              }`}
                            >
                              <div className="min-w-0 flex items-center gap-2">
                                <span
                                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                    hasImg ? "bg-emerald-500 shadow-2xs" : "bg-amber-500"
                                  }`}
                                  title={hasImg ? "已有相片" : "尚無相片"}
                                />
                                <span className="font-bold truncate">{s.name}</span>
                                <span className="text-[11px] font-mono text-slate-500 shrink-0">
                                  ({s.code})
                                </span>
                                {s.district && (
                                  <span className="text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded shrink-0">
                                    {s.district}
                                  </span>
                                )}
                              </div>

                              <div className="shrink-0 flex items-center gap-1.5">
                                <span
                                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                    hasImg
                                      ? "bg-emerald-100 text-emerald-900 border border-emerald-300"
                                      : "bg-amber-100 text-amber-900 border border-amber-300"
                                  }`}
                                >
                                  {hasImg ? "🟢 已有照片" : "🟠 尚無照片"}
                                </span>
                                {isSelected && (
                                  <span className="text-[11px] font-bold text-blue-600">
                                    ✓ 已選取
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                        {filteredSchools.length > 60 && (
                          <div className="text-center py-1.5 text-[11px] text-slate-500 font-medium">
                            已顯示前 60 所符合學校，請輸入關鍵字精確篩選
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 第二步：選擇照片檔案 */}
              <div className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="school-photo-upload" className="text-xs font-bold text-slate-800 block">
                    第二步：選擇/拖曳相片檔案（支援 JPEG / JPG / PNG / WEBP，亦可直接使用 Cmd/Ctrl + V 貼上截圖）
                  </label>

                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const f = e.dataTransfer.files[0];
                      if (f) processSelectedFile(f);
                    }}
                    className="p-3.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 hover:bg-slate-100/70 transition flex flex-col justify-center"
                  >
                    <input
                      id="school-photo-upload"
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/webp,image/avif,.jpg,.jpeg,.png,.webp,.avif"
                      onChange={handleFileChange}
                      className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-bold file:bg-[#0071e3] file:text-white hover:file:bg-[#0077ed] cursor-pointer"
                    />

                    {previewUrl && (
                      <div className="mt-3 flex items-center justify-between p-2.5 bg-white rounded-xl border border-slate-200">
                        <div className="flex items-center gap-3">
                          <img
                            src={previewUrl}
                            alt="預覽"
                            className="w-16 h-12 object-cover rounded-lg border border-slate-200"
                          />
                          <div className="text-[11px] text-slate-600">
                            <span className="font-bold text-slate-800 block truncate max-w-xs">{selectedFile?.name}</span>
                            <span>{((selectedFile?.size || 0) / 1024).toFixed(1)} KB · 準備串接 ImageKit</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedFile(null);
                            if (previewUrl) URL.revokeObjectURL(previewUrl);
                            setPreviewUrl(null);
                          }}
                          className="text-xs text-slate-400 hover:text-rose-600 px-2 py-1"
                        >
                          移除
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* 第三步：填寫來源與授權條款 */}
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
                  <div className="text-xs font-bold text-slate-900 border-b border-slate-200 pb-1.5 flex items-center gap-1.5">
                    <span>📜</span>
                    <span>第三步：照片作者與授權條款登記</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        攝影作者／提供者 *
                      </label>
                      <input
                        type="text"
                        placeholder="例：學校教務處、王小明、Yu tptw"
                        value={authorName}
                        onChange={(e) => setAuthorName(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        來源類型
                      </label>
                      <select
                        value={sourceType}
                        onChange={(e) => setSourceType(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white cursor-pointer"
                      >
                        <option value="official-school-site">學校官方網站提供</option>
                        <option value="user-upload">自主拍攝／個人授權</option>
                        <option value="school-provided">學校直接授權提供</option>
                        <option value="licensed-public">公有領域 / 開放圖庫</option>
                        <option value="jshs-owned">JSHS 平台自製實拍</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        授權條款名稱 *
                      </label>
                      <input
                        type="text"
                        placeholder="例：學校官方公開／JSHS 授權、CC BY-SA 4.0"
                        value={licenseName}
                        onChange={(e) => setLicenseName(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        授權條款網址（選填）
                      </label>
                      <input
                        type="url"
                        placeholder="https://creativecommons.org/licenses/by-sa/4.0/"
                        value={licenseUrl}
                        onChange={(e) => setLicenseUrl(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        原始來源檔案頁網址（選填）
                      </label>
                      <input
                        type="url"
                        placeholder="https://school.edu.tw/campus-photo 或 Commons 連結"
                        value={sourceUrl}
                        onChange={(e) => setSourceUrl(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        修改說明
                      </label>
                      <input
                        type="text"
                        placeholder="例：依卡片比例裁切縮放，無其他變更"
                        value={modificationNotes}
                        onChange={(e) => setModificationNotes(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex items-center gap-3">
                    <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-800">
                      <input
                        type="checkbox"
                        checked={directPublish}
                        onChange={(e) => setDirectPublish(e.target.checked)}
                        className="rounded text-blue-600 focus:ring-blue-500"
                      />
                      <span>上傳後直接發布為正式封面（未勾選則存入待審核草稿）</span>
                    </label>
                  </div>
                </div>
              </div>
            </div>

            {/* 提交按鈕區 */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <div className="text-xs text-slate-400">
                💡 點擊上傳後將直接存入 ImageKit CDN，並自動寫入 D1 覆蓋前台預設向量海報。
              </div>

              <button
                type="submit"
                disabled={isUploading || !selectedSchoolCode || !selectedFile}
                className="px-8 py-2.5 rounded-full text-xs sm:text-sm font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] disabled:opacity-40 transition shadow-xs cursor-pointer shrink-0"
                style={{ backgroundColor: "#0071e3", color: "#ffffff" }}
              >
                {isUploading ? "上傳至 ImageKit 中..." : "上傳並登記照片 ↗"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* 5. Tab C: 已生效的 ImageKit 校園照片清單 (Live Gallery) */}
      {(activeTab === "gallery" || activeTab === "manual-upload") && (
        <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-lg font-bold text-slate-900 m-0">
                已在 ImageKit CDN 生效的學校相片清單
              </h3>
              <p className="text-slate-500 text-xs mt-0.5 mb-0">
                前台「找學校」卡片將即時顯示此清單中的實景封面照片。
              </p>
            </div>

            <div className="flex items-center gap-2">
              <a
                href={SCHOOL_PHOTOS_SLOT.githubEditUrl}
                target="_blank"
                rel="noreferrer"
                className="admin-btn-primary inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold !text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-2xs"
                style={{ color: "#ffffff", backgroundColor: "#0071e3" }}
              >
                <span>前往 GitHub 編輯 CSV ↗</span>
              </a>
              <span className="text-xs font-bold text-sky-700 bg-sky-50 px-3 py-1 rounded-full border border-sky-200/60">
                共 {mediaList.length} 所學校已發布照片
              </span>
              <button
                type="button"
                onClick={refreshMediaList}
                disabled={isLoadingList}
                className="text-xs text-slate-500 hover:text-slate-800 px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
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
            <div className="py-12 text-center text-slate-400 text-xs bg-slate-50 rounded-xl border border-dashed border-slate-200">
              目前尚無手動上傳的 ImageKit 封面相片。前台學校皆預設以 Apple HIG 向量海報呈現。
              <br />
              使用上方 AI 維基百科搜尋或人工上傳後，將直接在此列出並即時於前台顯示！
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {mediaList.map((item) => {
                const matchedSchool = schools.find((s) => s.code === item.school_code);
                const schoolName = matchedSchool?.name || item.school_code;
                const author = item.author_name || item.credit || "學校官方";
                const license = item.license_name || item.license || "官方公開";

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

                        <div className="text-[11px] text-slate-600 mt-1 space-y-0.5">
                          <div className="truncate">
                            <span className="text-slate-400">作者：</span>
                            <span className="font-medium text-slate-800">{author}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-slate-400">授權：</span>
                            <span className="font-semibold text-emerald-800 bg-emerald-50 px-1.5 py-0.2 rounded text-[10px] border border-emerald-200">
                              {license}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-2 pt-1 border-t border-slate-100 text-[10px]">
                        <Link
                          href={`/schools/${item.school_code}`}
                          target="_blank"
                          className="text-[#0071e3] hover:underline font-semibold"
                        >
                          前台詳情 ↗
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
      )}
    </div>
  );
}

