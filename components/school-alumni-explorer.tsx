"use client";

import Link from "next/link";
import type { SchoolSearchIndexEntry } from "@/lib/school-search-index";
import { districtCode } from "@/lib/school-districts";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlumniSharing } from "@/components/alumni-sharing";
import { SchoolReviewModal } from "@/components/school-review-modal";
import { SiteIcon } from "@/components/site-icons";
import "@/components/school-discovery.css";
import "@/components/school-animations.css";

type Review = Readonly<{
  id: string;
  district: string;
  school_code: string;
  school_name: string;
  nickname: string;
  graduation_year: string;
  exam_score: string;
  admission_score: string;
  admission_result: string;
  content: string;
  created_at: string;
}>;

type History = Readonly<{
  districtCode: string;
  code: string;
  referenceScore: string;
  scoreYear: string;
}>;

export function SchoolAlumniExplorer({
  districtOptions,
  initialDistrict = "all",
  initialSchoolCode = "",
}: {
  districtOptions: readonly { code: string; label: string }[];
  initialDistrict?: string;
  initialSchoolCode?: string;
}) {
  const [reviews, setReviews] = useState<readonly Review[]>([]);
  const [schools, setSchools] = useState<readonly SchoolSearchIndexEntry[]>([]);
  const [history, setHistory] = useState<readonly History[]>([]);
  const [query, setQuery] = useState("");
  const [district, setDistrict] = useState(initialDistrict || "all");
  const [selectedSchoolCode, setSelectedSchoolCode] = useState(initialSchoolCode);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(() => typeof window !== "undefined" && window.location.search.includes("action=submit"));
  const [isDistrictMenuOpen, setIsDistrictMenuOpen] = useState(false);
  const districtDropdownRef = useRef<HTMLDivElement>(null);

  // Close district dropdown when clicking outside
  useEffect(() => {
    if (!isDistrictMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (districtDropdownRef.current && !districtDropdownRef.current.contains(e.target as Node)) {
        setIsDistrictMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isDistrictMenuOpen]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/school-reviews", { headers: { accept: "application/json" } }).then(async (response) =>
        response.ok ? (response.json() as Promise<{ reviews?: Review[] }>) : { reviews: [] }
      ),
      fetch("/data/school-search-index.json", { headers: { accept: "application/json" } }).then(async (response) =>
        response.ok ? (response.json() as Promise<{ schools?: SchoolSearchIndexEntry[] }>) : { schools: [] }
      ),
      fetch("/it_hs/admission-history.json", { headers: { accept: "application/json" } }).then(async (response) =>
        response.ok ? (response.json() as Promise<{ schools?: History[] }>) : { schools: [] }
      ),
    ])
      .then(([reviewPayload, schoolPayload, historyPayload]) => {
        if (!active) return;
        setReviews(Array.isArray(reviewPayload.reviews) ? reviewPayload.reviews : []);
        setSchools(Array.isArray(schoolPayload.schools) ? schoolPayload.schools : []);
        setHistory(Array.isArray(historyPayload.schools) ? historyPayload.schools : []);
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const needle = normalize(query);
    return reviews.filter((review) => {
      const haystack = normalize(`${review.school_name} ${review.school_code} ${review.content} ${review.nickname}`);
      return (!needle || haystack.includes(needle)) && (district === "all" || review.district === district);
    });
  }, [district, query, reviews]);

  const selectableSchools = useMemo(
    () =>
      schools
        .filter((school) => district === "all" || school.admissionDistricts.some((label) => districtCode(label) === districtCode(district)))
        .sort((a, b) => a.name.localeCompare(b.name, "zh-TW")),
    [district, schools]
  );

  const selectedSchool = schools.find(
    (school) =>
      school.code === selectedSchoolCode &&
      (district === "all" || school.admissionDistricts.some((label) => districtCode(label) === districtCode(district)))
  );

  const selectedHistory = history.find(
    (item) => item.code === selectedSchoolCode && item.districtCode === districtCode(selectedSchool?.admissionDistricts[0] || "")
  );

  const districtLabels = useMemo(() => new Map(districtOptions.map((option) => [option.code, option.label])), [districtOptions]);

  return (
    <>
      <div className="sd-root stitch-portal-canvas">
        <div className="stitch-portal-container">
          {/* 1. Apple HIG Header */}
          <header className="sv-hero border-0 bg-transparent p-0 m-0">
            <div className="stitch-hero-wrap animate-fadeInUp delay-1">
              <div className="stitch-page-header flex flex-col md:flex-row md:items-end justify-between gap-5 w-full">
                <div className="stitch-hero-copy">
                  <div className="stitch-hero-eyebrow">
                    <SiteIcon name="book" size={16} />
                    <span>學長姐分享</span>
                  </div>
                  <h1 className="stitch-hero-title">學長姐經驗與心得分享</h1>
                </div>

                {/* Top Right Action Pill */}
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    aria-label="＋ 投稿我的錄取成績與心得"
                    onClick={() => setIsModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0071e3] px-4 py-2 text-[13px] font-bold !text-white shadow-sm hover:bg-[#0077ed] transition-all transform hover:-translate-y-0.5"
                  >
                    <SiteIcon name="pencil" size={15} className="text-white shrink-0" />
                    <span>投稿我的錄取成績與心得</span>
                    <span className="sr-only">＋ 投稿我的錄取成績與心得</span>
                  </button>
                </div>
              </div>
            </div>
          </header>

        {/* Unified Search & Discovery Console (stitch-search-card) */}
        <section className="stitch-search-card rounded-[28px] p-4 sm:p-5 bg-white border border-slate-100 shadow-[0_4px_24px_rgba(0,0,0,0.04)] mb-6">
          <div className="stitch-search-top-row flex flex-col sm:flex-row items-center gap-3 w-full">
            {/* 80% Full-rounded Search Box with Live Count & Submit Button */}
            <div className="stitch-search-input-pill flex items-center flex-1 w-full bg-[#f1f5f9] rounded-full px-3 py-1.5 border border-slate-200 transition-all focus-within:border-blue-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-100">
              <SiteIcon name="search" size={18} className="text-slate-400 mr-2 shrink-0 ml-1.5" />
              <label className="sr-only" htmlFor="alumni-search">
                搜尋學校或分享內容
              </label>
              <input
                id="alumni-search"
                className="stitch-search-input-field flex-1 bg-transparent border-0 outline-none text-slate-900 text-sm placeholder:text-slate-400 min-w-0"
                placeholder="搜尋學校名稱、校代碼或心得內容（例如：中科實驗、通勤、特色課程...）"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoComplete="off"
              />
              {query ? (
                <span className="text-[11px] font-bold bg-blue-100/80 text-blue-800 px-2.5 py-0.5 rounded-full shrink-0 mr-1.5">
                  {filtered.length} 則
                </span>
              ) : null}
              {query ? (
                <button
                  type="button"
                  aria-label="清除文字"
                  className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer mr-1.5 border-0 bg-transparent flex items-center justify-center text-xs"
                  onClick={() => setQuery("")}
                >
                  ✕
                </button>
              ) : null}
              <button
                className="stitch-search-submit-btn inline-flex items-center gap-1 bg-[#0071e3] text-white rounded-full px-4 py-1.5 text-xs font-bold hover:bg-[#0077ed] transition-all shrink-0"
                type="button"
              >
                <span>搜尋</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>

            {/* Right District Dropdown Selector Capsule */}
            <div className="relative shrink-0 w-full sm:w-auto" ref={districtDropdownRef}>
              <button
                type="button"
                onClick={() => setIsDistrictMenuOpen((v) => !v)}
                className="stitch-district-picker-btn inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-all w-full sm:w-auto justify-between sm:justify-start"
              >
                <SiteIcon name="route" size={15} className="text-blue-600 shrink-0" />
                <span className="text-slate-500">就學區：</span>
                <span className="font-bold text-slate-900">
                  {district === "all" ? "全部就學區" : districtOptions.find((d) => d.code === district)?.label || district}
                </span>
                <span className={`text-slate-400 text-[10px] transition-transform duration-200 ${isDistrictMenuOpen ? "rotate-180" : ""}`}>
                  ▼
                </span>
              </button>

              {isDistrictMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 max-h-80 overflow-y-auto rounded-2xl bg-white p-2 shadow-2xl border border-slate-100 z-30">
                  <div className="px-3 py-1.5 text-[11px] font-bold text-slate-400">
                    切換全臺 15 個就學區
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDistrict("all");
                      setSelectedSchoolCode("");
                      setIsDistrictMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors ${
                      district === "all" ? "bg-blue-50 text-blue-600 font-bold" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <span>全部就學區</span>
                    {district === "all" && <span>✓</span>}
                  </button>
                  {districtOptions.map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => {
                        setDistrict(item.code);
                        setSelectedSchoolCode("");
                        setIsDistrictMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors ${
                        district === item.code ? "bg-blue-50 text-blue-600 font-bold" : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span>{item.label}</span>
                      {district === item.code && <span>✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Status Counts Pill */}
        <div className="mt-2 mb-6 flex flex-wrap items-center gap-3">
          <span className="jshs-chip">目前 {filtered.length} 則分享</span>
          <span className="text-xs leading-5 text-slate-500">非官方內容，請自行核對年度與校科。</span>
        </div>

        {/* School Review Submission Inline Helper */}
        <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
          <p className="jshs-eyebrow">匿名分享</p>
          <h2 className="mt-2 text-xl font-bold text-slate-900">選一間學校，分享你的會考與錄取經驗</h2>
          <label className="mt-4 grid max-w-xl gap-2 text-sm font-bold text-[var(--jshs-primary)]">
            學校
            <select
              value={selectedSchoolCode}
              onChange={(event) => setSelectedSchoolCode(event.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal text-slate-800 focus:border-blue-500 focus:outline-none"
            >
              <option value="">請選擇學校</option>
              {selectableSchools.map((school) => (
                <option
                  key={`${districtCode(school.admissionDistricts[0] || "")}:${school.code}`}
                  value={school.code}
                >
                  {school.name}（{school.code}）
                </option>
              ))}
            </select>
          </label>
          {selectedSchool ? (
            <div className="mt-6">
              <AlumniSharing
                district={districtCode(selectedSchool.admissionDistricts[0] || "")}
                schoolCode={selectedSchool.code}
                referenceScore={selectedHistory?.referenceScore || ""}
                scoreYear={selectedHistory?.scoreYear || ""}
              />
            </div>
          ) : (
            <p className="mt-4 text-xs sm:text-sm leading-6 jshs-muted-copy">
              送出前請先選擇學校；內容會先進入待審核資料表，管理員審核後才公開。
            </p>
          )}
        </section>

        {/* Loading and Error States */}
        {loading ? <div className="mt-6 p-8 text-center jshs-surface-card">正在載入學長姐分享…</div> : null}
        {loadError ? (
          <div className="mt-6 p-8 text-center jshs-surface-card">
            <h2 className="text-xl">分享暫時無法載入</h2>
            <p className="mt-2 text-sm leading-6 jshs-muted-copy">請稍後重新整理。</p>
          </div>
        ) : null}

        {/* Reviews Grid */}
        {!loading && !loadError && filtered.length ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {filtered.map((review) => (
              <article key={review.id} className="p-5 jshs-surface-card rounded-2xl border border-slate-100 bg-white shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-black tracking-[.12em] text-[var(--jshs-primary)]">
                      {districtLabels.get(review.district) || review.district} · {review.school_code}
                    </p>
                    <h2 className="mt-2 text-xl font-black">{review.school_name}</h2>
                  </div>
                  <span className="jshs-chip">非官方分享</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <span className="jshs-chip">{review.nickname || "匿名學長姐"}</span>
                  {review.graduation_year ? <span className="jshs-chip">{review.graduation_year} 畢業</span> : null}
                  {review.exam_score ? <span className="jshs-chip">會考成績：{review.exam_score}</span> : null}
                  {review.admission_score ? <span className="jshs-chip">最低錄取：{review.admission_score}</span> : null}
                  {review.admission_result ? <span className="jshs-chip">錄取結果：{review.admission_result}</span> : null}
                </div>
                <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-700">{review.content}</p>
                <Link
                  className="mt-4 inline-block text-sm font-black text-[var(--jshs-primary)] hover:underline"
                  href={`/schools/alumni?district=${review.district}&schoolCode=${review.school_code}`}
                >
                  選擇這間並留下分享 →
                </Link>
              </article>
            ))}
          </div>
        ) : null}

        {!loading && !loadError && !filtered.length ? (
          <div className="mt-6 rounded-2xl border border-dashed border-[var(--jshs-border)] p-8 text-center bg-white/50 backdrop-blur-sm">
            <h2 className="text-xl font-black">目前還沒有符合條件的公開分享</h2>
            <p className="mt-3 text-sm leading-6 jshs-muted-copy">先從上方選擇學校，就可以留下第一則待審核經驗。</p>
          </div>
        ) : null}
          </div>
        </div>

      <SchoolReviewModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        initialDistrict={district !== "all" ? district : "tp"}
        initialSchoolCode={selectedSchoolCode}
        initialSchoolName={selectedSchool?.name || ""}
      />
    </>
  );
}

function normalize(value: string) {
  return value.replace(/臺/g, "台").trim().toLocaleLowerCase("zh-TW");
}
