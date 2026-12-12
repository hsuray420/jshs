"use client";

import { useEffect, useState, useId } from "react";
import { SiteIcon } from "@/components/site-icons";
import { schoolDistrictOptions } from "@/lib/school-districts";
import type { SchoolSearchIndexEntry } from "@/lib/school-search-index";

export type SchoolReviewModalProps = {
  isOpen: boolean;
  onClose: () => void;
  initialDistrict?: string;
  initialSchoolCode?: string;
  initialSchoolName?: string;
  lockSchool?: boolean;
};

export function SchoolReviewModal({
  isOpen,
  onClose,
  initialDistrict = "tp",
  initialSchoolCode = "",
  initialSchoolName = "",
  lockSchool = false,
}: SchoolReviewModalProps) {
  const [selectedDistrict, setSelectedDistrict] = useState(initialDistrict);
  const [selectedSchoolCode, setSelectedSchoolCode] = useState(initialSchoolCode);
  const [selectedSchoolName, setSelectedSchoolName] = useState(initialSchoolName);
  const [schools, setSchools] = useState<readonly SchoolSearchIndexEntry[]>([]);

  // Keep district in sync when parent initialDistrict changes and modal is not locked
  const [prevInitialDistrict, setPrevInitialDistrict] = useState(initialDistrict);
  if (!lockSchool && initialDistrict !== prevInitialDistrict) {
    setPrevInitialDistrict(initialDistrict);
    setSelectedDistrict(initialDistrict);
  }

  const district = lockSchool ? initialDistrict : selectedDistrict;
  const schoolCode = lockSchool ? initialSchoolCode : selectedSchoolCode;
  const schoolName = lockSchool ? initialSchoolName : selectedSchoolName;

  const [nickname, setNickname] = useState("");
  const [graduationYear, setGraduationYear] = useState("");
  const [examScore, setExamScore] = useState("");
  const [admissionScore, setAdmissionScore] = useState("");
  const [admissionResult, setAdmissionResult] = useState("");
  const [content, setContent] = useState("");
  const [consent, setConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [statusError, setStatusError] = useState("");

  const titleId = useId();

  // Load school list for dropdown if not locked
  useEffect(() => {
    if (lockSchool || schools.length > 0) return;
    fetch("/data/school-search-index.json", { headers: { accept: "application/json" } })
      .then((r) => (r.ok ? (r.json() as Promise<{ schools?: SchoolSearchIndexEntry[] }>) : { schools: [] }))
      .then((payload) => {
        if (Array.isArray(payload.schools)) {
          setSchools(payload.schools);
        }
      })
      .catch(() => {});
  }, [lockSchool, schools.length]);

  // ESC key handler
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatusError("");

    if (!district || !schoolCode) {
      setStatusError("請選擇就學區與學校。");
      return;
    }
    if (content.trim().length < 10) {
      setStatusError("分享心得請至少填寫 10 個字，讓學弟妹能理解你的實際經驗。");
      return;
    }
    if (!consent) {
      setStatusError("請勾選確認為個人經驗並同意以非官方分享公開。");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/school-reviews", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          district,
          schoolCode,
          nickname: nickname.trim() || "匿名學長姐",
          graduationYear: graduationYear.trim(),
          examScore: examScore.trim(),
          admissionScore: admissionScore.trim(),
          admissionResult: admissionResult.trim(),
          content: content.trim(),
          consent: true,
        }),
      });

      const payload = (await response.json().catch(() => null)) as {
        ok?: boolean;
        status?: string;
        error?: string;
      } | null;

      if (response.ok && payload?.status === "pending") {
        setSubmitted(true);
      } else {
        setStatusError(
          payload?.error === "review_service_unavailable"
            ? "投稿服務暫時忙碌中，請稍後再試。"
            : "投稿尚未送出，請檢查填寫欄位後重試。"
        );
      }
    } catch {
      setStatusError("網路連線異常，請檢查連線後重試。");
    } finally {
      setSubmitting(false);
    }
  }

  function handleResetAndClose() {
    setSubmitted(false);
    setStatusError("");
    setContent("");
    setNickname("");
    setGraduationYear("");
    setExamScore("");
    setAdmissionScore("");
    setAdmissionResult("");
    setConsent(false);
    onClose();
  }

  // Filtered schools for select dropdown
  const districtLabel = schoolDistrictOptions.find((opt) => opt.code === district)?.label;
  const districtSchools = schools.filter(
    (s) =>
      !district ||
      district === "all" ||
      (districtLabel
        ? s.admissionDistricts.some((d) => d === districtLabel || (districtLabel !== "基北區" && d.includes(districtLabel)) || districtLabel.includes(d))
        : false)
  );

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/45 p-4 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative my-8 w-full max-w-xl rounded-[24px] border border-slate-200/80 bg-white p-6 shadow-2xl transition-all sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉對話框"
          className="absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-800 transition-colors"
        >
          <SiteIcon name="close" size={18} />
        </button>

        {submitted ? (
          <div className="py-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <SiteIcon name="check" size={32} />
            </div>
            <h2 className="mt-4 text-2xl font-black text-slate-900">投稿成功！感謝你的熱心分享</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              你的會考錄取成績與學校心得已送入 <strong>Cloudflare D1</strong> 待審佇列。
              <br />
              經管理員核對確認後，將公開顯示於學長姐經驗與 CSV 歷年升學資料庫中。
            </p>
            <div className="mt-7">
              <button
                type="button"
                onClick={handleResetAndClose}
                className="inline-flex items-center justify-center rounded-xl bg-[#0071e3] px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#0077ed] transition-colors"
              >
                關閉
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#0071e3]">
                <SiteIcon name="pencil" size={16} />
                <span>社群經驗共建</span>
              </div>
              <h2 id={titleId} className="mt-1 text-2xl font-black text-slate-900">
                分享錄取成績／學校心得
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                你的真實數據與經驗，能幫助迷惘的國中學弟妹更踏實地選填志願。
              </p>
            </div>

            {/* School Locking or Selectors */}
            <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
              {lockSchool ? (
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500">已鎖定學校</span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                      🔒 預填本校
                    </span>
                  </div>
                  <p className="mt-1 text-base font-bold text-slate-800">
                    {schoolName || "學校名稱"}
                    <span className="ml-2 text-xs font-normal text-slate-500">（代碼：{schoolCode}）</span>
                  </p>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs font-bold text-slate-700">
                    就學區 *
                    <select
                      value={district}
                      onChange={(e) => {
                        setSelectedDistrict(e.target.value);
                        setSelectedSchoolCode("");
                        setSelectedSchoolName("");
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm focus:border-[#0071e3] focus:outline-none"
                    >
                      {schoolDistrictOptions.map((opt) => (
                        <option key={opt.code} value={opt.code}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="text-xs font-bold text-slate-700">
                    目標學校 *
                    <select
                      value={schoolCode}
                      onChange={(e) => {
                        const target = districtSchools.find((s) => s.code === e.target.value);
                        setSelectedSchoolCode(e.target.value);
                        if (target) setSelectedSchoolName(target.name);
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm focus:border-[#0071e3] focus:outline-none"
                    >
                      <option value="">請選擇學校</option>
                      {districtSchools.map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.name}（{s.code}）
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
            </div>

            {/* Score & Detail Inputs */}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-bold text-slate-700">
                你的稱呼（可匿名）
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="例：高二學長、小明（預設匿名）"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm focus:border-[#0071e3] focus:outline-none"
                />
              </label>

              <label className="text-xs font-bold text-slate-700">
                畢業／入學年度
                <input
                  type="text"
                  value={graduationYear}
                  onChange={(e) => setGraduationYear(e.target.value)}
                  placeholder="例：113、112"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm focus:border-[#0071e3] focus:outline-none"
                />
              </label>

              <label className="text-xs font-bold text-slate-700">
                你的會考成績
                <input
                  type="text"
                  value={examScore}
                  onChange={(e) => setExamScore(e.target.value)}
                  placeholder="例：5A10+ 作文5級分、3A2B"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm focus:border-[#0071e3] focus:outline-none"
                />
              </label>

              <label className="text-xs font-bold text-slate-700">
                錄取科別／管道
                <input
                  type="text"
                  value={admissionResult}
                  onChange={(e) => setAdmissionResult(e.target.value)}
                  placeholder="例：普通科、電機科、免試入學"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm focus:border-[#0071e3] focus:outline-none"
                />
              </label>

              <label className="text-xs font-bold text-slate-700 sm:col-span-2">
                你知道的最低錄取分數（可留空）
                <input
                  type="text"
                  value={admissionScore}
                  onChange={(e) => setAdmissionScore(e.target.value)}
                  placeholder="例：該科最低約 5A 92點、30.8分"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm focus:border-[#0071e3] focus:outline-none"
                />
              </label>
            </div>

            {/* Content Textarea */}
            <label className="block text-xs font-bold text-slate-700">
              學校就讀心得或想法 *（至少 10 字）
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={4}
                placeholder="分享學校真實環境、讀書風氣、社團生活、通勤建議，或是你覺得適合什麼樣特質的學弟妹…"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm focus:border-[#0071e3] focus:outline-none"
              />
            </label>

            {/* Consent Checkbox */}
            <label className="flex items-start gap-2 text-xs text-slate-600">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 rounded text-[#0071e3] focus:ring-[#0071e3]"
              />
              <span>我確認這是我的真實個人經驗，並同意以非官方社群內容授權本站整理公開。</span>
            </label>

            {statusError && (
              <p className="text-xs font-bold text-rose-600" role="alert">
                ⚠️ {statusError}
              </p>
            )}

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-[#0071e3] px-5 py-2 text-sm font-bold text-white shadow-sm hover:bg-[#0077ed] disabled:opacity-50 transition-colors"
              >
                {submitting ? "送出中…" : "確認送出（進入待審核）"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
