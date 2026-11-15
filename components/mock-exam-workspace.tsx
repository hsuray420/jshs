"use client";

import { useEffect, useMemo, useState } from "react";
import {
  calculateAdmissionScore,
  getAdmissionRule,
  isAdmissionDistrict,
  type AdmissionDistrict,
  type ExamGrade,
} from "@/lib/admission-score";
import { ScoreRuleSources } from "@/components/score-rule-sources";

export type MockRecord = {
  id: string;
  name: string;
  date: string;
  subjects: Record<string, number | null>;
  essay: string;
  createdAt: string;
  updatedAt?: string;
  district?: string;
};

const KEY = "jshs_mock_exam_records";
const subjects = ["國文", "數學", "英文", "社會", "自然"] as const;
type SubjectName = (typeof subjects)[number];

const subjectToExamKey: Record<SubjectName, "chineseGrade" | "mathGrade" | "englishGrade" | "socialGrade" | "scienceGrade"> = {
  國文: "chineseGrade",
  數學: "mathGrade",
  英文: "englishGrade",
  社會: "socialGrade",
  自然: "scienceGrade",
};

const gradePills: readonly ExamGrade[] = ["A++", "A+", "A", "B++", "B+", "B", "C"];
const writingPills: readonly string[] = ["6", "5", "4", "3", "2", "1", "0"];

const districtOptions: readonly { code: AdmissionDistrict; label: string }[] = [
  { code: "tp", label: "基北區" },
  { code: "ct", label: "中投區" },
  { code: "taoyuan-lienchiang", label: "桃連區" },
  { code: "hsinchu-miaoli", label: "竹苗區" },
  { code: "changhua", label: "彰化區" },
  { code: "tainan", label: "臺南區" },
  { code: "kaohsiung", label: "高雄區" },
  { code: "chiayi", label: "嘉義區" },
  { code: "yunlin", label: "雲林區" },
  { code: "pingtung", label: "屏東區" },
  { code: "ilan", label: "宜蘭區" },
  { code: "hualien", label: "花蓮區" },
  { code: "taitung", label: "臺東區" },
  { code: "penghu", label: "澎湖區" },
  { code: "kinmen", label: "金門區" },
];

function gradeToScore(grade: string): number {
  switch (grade) {
    case "A++": return 100;
    case "A+": return 90;
    case "A": return 82;
    case "B++": return 75;
    case "B+": return 65;
    case "B": return 52;
    case "C": return 38;
    default: return 0;
  }
}

function scoreToGrade(score: number | null | undefined): string {
  if (score == null || Number.isNaN(score)) return "";
  if (score >= 95) return "A++";
  if (score >= 88) return "A+";
  if (score >= 80) return "A";
  if (score >= 70) return "B++";
  if (score >= 60) return "B+";
  if (score >= 45) return "B";
  return "C";
}

type FormState = {
  name: string;
  date: string;
  district: AdmissionDistrict;
  grades: Record<SubjectName, string>;
  rawScores: Record<SubjectName, string>;
  essay: string;
};

function newForm(): FormState {
  return {
    name: "第 1 次模擬考",
    date: new Date().toISOString().slice(0, 10),
    district: "ct",
    grades: Object.fromEntries(subjects.map((s) => [s, ""])) as Record<SubjectName, string>,
    rawScores: Object.fromEntries(subjects.map((s) => [s, ""])) as Record<SubjectName, string>,
    essay: "5",
  };
}

function formFromRecord(record: MockRecord): FormState {
  const rawScores = Object.fromEntries(
    subjects.map((s) => [s, record.subjects[s] == null ? "" : String(record.subjects[s])])
  ) as Record<SubjectName, string>;

  const grades = Object.fromEntries(
    subjects.map((s) => [s, scoreToGrade(record.subjects[s])])
  ) as Record<SubjectName, string>;

  const district = record.district && isAdmissionDistrict(record.district) ? record.district : "ct";
  const essay = record.essay.replace(/[^0-9]/g, "") || "5";

  return {
    name: record.name,
    date: record.date,
    district,
    grades,
    rawScores,
    essay,
  };
}

function parseLocal(): MockRecord[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function MockExamWorkspace({
  mode = "manage",
  isMember = false,
}: {
  mode?: "manage" | "trends";
  isMember?: boolean;
}) {
  const [records, setRecords] = useState<MockRecord[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState<FormState>(newForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewedId, setViewedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      const localRecords = parseLocal();
      try {
        if (!isMember) {
          setRecords(localRecords);
        } else {
          const response = await fetch("/api/mock-exams", { headers: { accept: "application/json" } });
          if (!response.ok) throw new Error("sync");
          const payload = await response.json() as { records?: MockRecord[] };
          const cloudRecords = payload.records || [];
          setRecords(cloudRecords.sort((a, b) => b.date.localeCompare(a.date)));
        }
      } catch {
        setRecords(localRecords);
        setError(isMember ? "會員模考紀錄同步失敗，仍顯示本機資料；請重試。" : "讀取本機模考紀錄失敗，請重試。");
      } finally {
        setLoaded(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isMember]);

  // Live Score calculation using identical engine as admission-calculator
  const liveCalculation = useMemo(() => {
    try {
      const examInput = {
        chineseGrade: (form.grades["國文"] || undefined) as ExamGrade | undefined,
        mathGrade: (form.grades["數學"] || undefined) as ExamGrade | undefined,
        englishGrade: (form.grades["英文"] || undefined) as ExamGrade | undefined,
        socialGrade: (form.grades["社會"] || undefined) as ExamGrade | undefined,
        scienceGrade: (form.grades["自然"] || undefined) as ExamGrade | undefined,
        writingLevel: form.essay ? Number(form.essay) : 0,
      };

      const result = calculateAdmissionScore({
        district: form.district,
        exam: examInput,
      });

      const rule = getAdmissionRule(form.district);
      const filledCount = subjects.filter((s) => Boolean(form.grades[s])).length + (form.essay ? 1 : 0);

      return {
        rule,
        result,
        filledCount,
        examScore: result.exam.examPerformanceScore,
        examPoints: result.exam.examTotalPoints,
        totalScore: result.totalScore,
      };
    } catch {
      return null;
    }
  }, [form.district, form.grades, form.essay]);

  const setSubjectGrade = (subject: SubjectName, grade: string) => {
    const currentGrade = form.grades[subject];
    const newGrade = currentGrade === grade ? "" : grade;
    setForm((prev) => ({
      ...prev,
      grades: { ...prev.grades, [subject]: newGrade },
      rawScores: {
        ...prev.rawScores,
        [subject]: newGrade ? String(gradeToScore(newGrade)) : "",
      },
    }));
  };

  const fillMaxGrades = () => {
    setForm((prev) => ({
      ...prev,
      grades: Object.fromEntries(subjects.map((s) => [s, "A++"])) as Record<SubjectName, string>,
      rawScores: Object.fromEntries(subjects.map((s) => [s, "100"])) as Record<SubjectName, string>,
      essay: "6",
    }));
  };

  async function saveRecord(record: MockRecord) {
    const next = [record, ...records.filter((item) => item.id !== record.id)].sort((a, b) => b.date.localeCompare(a.date));
    setRecords(next);
    localStorage.setItem(KEY, JSON.stringify(next));
    if (isMember) {
      const response = await fetch("/api/mock-exams", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(record),
      });
      if (!response.ok) throw new Error("sync");
    }
  }

  async function removeRecord(id: string) {
    const previous = records;
    const next = previous.filter((record) => record.id !== id);
    setRecords(next);
    localStorage.setItem(KEY, JSON.stringify(next));
    if (isMember) {
      const response = await fetch("/api/mock-exams", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!response.ok) {
        setRecords(previous);
        localStorage.setItem(KEY, JSON.stringify(previous));
        throw new Error("delete");
      }
    }
  }

  async function clearRecords() {
    const previous = records;
    setRecords([]);
    localStorage.setItem(KEY, "[]");
    if (isMember) {
      const response = await fetch("/api/mock-exams", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      if (!response.ok) {
        setRecords(previous);
        localStorage.setItem(KEY, JSON.stringify(previous));
        throw new Error("clear");
      }
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");

    // Prepare standard 0-100 subject scores for backend compatibility
    const parsedSubjects: Record<string, number | null> = {};
    for (const s of subjects) {
      const raw = form.rawScores[s]?.trim();
      const grade = form.grades[s];
      if (raw !== "" && !Number.isNaN(Number(raw))) {
        const val = Number(raw);
        if (Number.isInteger(val) && val >= 0 && val <= 100) {
          parsedSubjects[s] = val;
        } else {
          parsedSubjects[s] = grade ? gradeToScore(grade) : null;
        }
      } else if (grade) {
        parsedSubjects[s] = gradeToScore(grade);
      } else {
        parsedSubjects[s] = null;
      }
    }

    if (!form.name.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(form.date)) {
      setError("請填寫考試名稱與有效日期。");
      return;
    }

    setSaving(true);
    const existing = editingId ? records.find((record) => record.id === editingId) : undefined;
    const record: MockRecord = {
      id: existing?.id || crypto.randomUUID(),
      name: form.name.trim(),
      date: form.date,
      district: form.district,
      subjects: parsedSubjects,
      essay: form.essay.trim().slice(0, 40),
      createdAt: existing?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      await saveRecord(record);
      setForm(newForm());
      setEditingId(null);
    } catch {
      setError(
        isMember
          ? "保存或同步失敗，資料已留在本機，請重試。"
          : "保存失敗，請檢查瀏覽器儲存空間後重試。"
      );
    } finally {
      setSaving(false);
    }
  }

  async function runAction(action: () => Promise<void>, message: string) {
    setError("");
    try {
      await action();
    } catch {
      setError(message);
    }
  }

  const trend = useMemo(
    () =>
      subjects.map((subject) => {
        const values = [...records]
          .sort((a, b) => b.date.localeCompare(a.date))
          .map((record) => record.subjects[subject])
          .filter((value): value is number => typeof value === "number");
        return {
          subject,
          latest: values[0],
          best: values.length ? Math.max(...values) : undefined,
          delta: values.length > 1 ? values[0] - values[1] : undefined,
        };
      }),
    [records]
  );

  if (!loaded) {
    return (
      <section className="mx-auto w-[min(1120px,calc(100%-32px))] py-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500 shadow-xs">
          載入模考紀錄中…
        </div>
      </section>
    );
  }

  // Trends mode view
  if (mode === "trends") {
    return (
      <section className="mx-auto w-[min(1120px,calc(100%-32px))] py-8 space-y-6">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <h2 className="text-xl font-bold text-slate-900">科目趨勢與待加強</h2>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
              {records.length} 次模考紀錄
            </span>
          </div>

          {records.length < 2 ? (
            <p className="mt-4 text-sm text-slate-500">
              {records.length === 0
                ? "尚無紀錄，新增至少兩次模考後才能分析。"
                : "目前只有一筆資料，先保存下一次模考才能比較變化。"}
            </p>
          ) : (
            <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {trend.map((item) => (
                <article
                  key={item.subject}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 transition hover:bg-slate-50"
                >
                  <div className="flex items-center justify-between">
                    <strong className="text-sm font-bold text-slate-900">{item.subject}</strong>
                    {item.delta !== undefined ? (
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                          item.delta > 0
                            ? "bg-emerald-50 text-emerald-700"
                            : item.delta < 0
                            ? "bg-rose-50 text-rose-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {item.delta > 0 ? `+${item.delta}` : item.delta}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </div>
                  <div className="mt-3 flex items-baseline justify-between text-xs text-slate-600">
                    <span>
                      最新 <strong className="text-slate-900 text-sm">{item.latest ?? "—"}</strong>
                    </span>
                    <span className="text-slate-400">最佳 {item.best ?? "—"}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <ScoreRuleSources currentDistrict={form.district} />
      </section>
    );
  }

  // Main Interactive Management Workspace
  return (
    <section className="mx-auto w-[min(1120px,calc(100%-32px))] py-6 pb-16 space-y-8">
      {/* 15 Districts Selector Bar */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {districtOptions.map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => setForm((prev) => ({ ...prev, district: item.code }))}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                form.district === item.code
                  ? "bg-[#0071e3] text-white shadow-xs"
                  : "bg-slate-100/80 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_350px]">
        {/* Interactive Grade Picker Form */}
        <form onSubmit={submit} className="space-y-6">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-7 shadow-xs space-y-6">
            {/* Top Exam Info row */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  aria-label="考試名稱"
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="考試名稱（如：第一次模擬考）"
                  className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                <input
                  aria-label="考試日期"
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
              </div>

              <button
                type="button"
                onClick={fillMaxGrades}
                className="text-xs text-[#0071e3] font-semibold hover:underline self-end sm:self-auto"
              >
                ⚡ 一鍵點滿 5A 寫作6級
              </button>
            </div>

            {/* 5 Subjects Interactive Pill Grids */}
            <div className="space-y-4">
              {subjects.map((subject) => {
                const currentVal = form.grades[subject];
                return (
                  <div
                    key={subject}
                    className="rounded-xl border border-slate-100 bg-slate-50/50 p-3 sm:p-3.5 transition hover:border-slate-200"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-bold text-slate-800">{subject}</span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
                        {currentVal ? (
                          <span className="text-[#0071e3] font-bold">{currentVal}</span>
                        ) : (
                          <span className="text-slate-400 font-mono">—</span>
                        )}
                      </span>
                    </div>

                    <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                      {gradePills.map((grade) => {
                        const isSelected = currentVal === grade;
                        return (
                          <button
                            key={grade}
                            type="button"
                            onClick={() => setSubjectGrade(subject, grade)}
                            className={`min-h-10 rounded-xl text-xs font-bold transition-all active:scale-95 ${
                              isSelected
                                ? "bg-[#0071e3] text-white shadow-xs ring-2 ring-blue-500/30"
                                : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200/70"
                            }`}
                          >
                            {grade}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Writing (Essay) Pill Grid */}
              <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3 sm:p-3.5 transition hover:border-slate-200">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-800">寫作測驗（作文）</span>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600">
                    {form.essay ? (
                      <span className="text-[#0071e3] font-bold">{form.essay} 級分</span>
                    ) : (
                      <span className="text-slate-400 font-mono">—</span>
                    )}
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                  {writingPills.map((level) => {
                    const isSelected = form.essay === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setForm((prev) => ({ ...prev, essay: isSelected ? "" : level }))}
                        className={`min-h-10 rounded-xl text-xs font-bold transition-all active:scale-95 ${
                          isSelected
                            ? "bg-[#0071e3] text-white shadow-xs ring-2 ring-blue-500/30"
                            : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200/70"
                        }`}
                      >
                        {level} 級分
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[#0071e3] px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#0077ed] transition active:scale-95 disabled:opacity-50"
                >
                  {saving ? "保存中…" : editingId ? "更新模考" : "保存模考"}
                </button>
                {editingId ? (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setForm(newForm());
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
                  >
                    取消編輯
                  </button>
                ) : null}
              </div>

              {editingId ? (
                <span className="text-xs font-bold text-amber-600">
                  正在編輯模擬考
                </span>
              ) : null}
            </div>

            {error && (
              <p role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs font-bold text-rose-700">
                {error}
              </p>
            )}
          </div>
        </form>

        {/* Live Sticky Scoreboard */}
        <aside className="space-y-6">
          <div className="sticky top-20 rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs space-y-5">
            <div className="rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 p-5 text-white shadow-xs">
              <div className="flex items-center justify-between text-xs text-white/70">
                <span>{liveCalculation?.rule.label} 試算</span>
                <span className="font-mono">{liveCalculation?.filledCount}/6 科</span>
              </div>

              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-4xl font-black tracking-tight">
                  {liveCalculation?.examScore ?? "—"}
                </span>
                <span className="text-xs text-white/70">會考積分</span>
              </div>

              {liveCalculation?.examPoints ? (
                <div className="mt-2 pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                  <span className="text-white/80">超額比序積點</span>
                  <span className="font-mono font-bold text-amber-300">
                    {liveCalculation.examPoints} 點
                  </span>
                </div>
              ) : null}
            </div>

            {/* Score breakdown per subject */}
            <div className="space-y-2 text-xs">
              {subjects.map((s) => (
                <div key={s} className="flex items-center justify-between py-1 border-b border-slate-100">
                  <span className="font-semibold text-slate-600">{s}</span>
                  <span className="font-mono font-bold text-slate-900">
                    {form.grades[s] || "—"}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between py-1">
                <span className="font-semibold text-slate-600">寫作測驗</span>
                <span className="font-mono font-bold text-slate-900">
                  {form.essay ? `${form.essay} 級分` : "—"}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
              <span>{isMember ? "會員雲端同步" : "本機裝置保存"}</span>
              <span>滿分 {liveCalculation?.rule.totalScore} 分</span>
            </div>
          </div>
        </aside>
      </div>

      {/* History Records List */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h2 className="text-lg font-bold text-slate-900">歷次紀錄</h2>
          {records.length > 0 ? (
            <button
              type="button"
              className="text-xs font-semibold text-rose-600 hover:underline"
              onClick={() => runAction(clearRecords, "清除同步失敗，請重試。")}
            >
              清除全部
            </button>
          ) : null}
        </div>

        {!records.length ? (
          <p className="py-8 text-center text-sm text-slate-400">尚無紀錄，先建立一次模擬考。</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {records.map((record) => {
              const districtName = districtOptions.find((d) => d.code === record.district)?.label || "中投區";
              return (
                <article
                  key={record.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/60 p-4 transition hover:bg-slate-50 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <strong className="text-sm font-bold text-slate-900 block">{record.name}</strong>
                      <time dateTime={record.date} className="text-xs text-slate-400 block mt-0.5">
                        {record.date} · {districtName}
                      </time>
                    </div>
                    <span className="rounded-md bg-white border border-slate-200 px-2 py-0.5 text-xs font-bold text-blue-700">
                      {record.essay ? `${record.essay}` : "作文待填"}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {subjects.map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded bg-white border border-slate-200/70 text-slate-700">
                        {s} <strong className="text-slate-900">{record.subjects[s] ?? "—"}</strong>
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 text-xs">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        className="font-bold text-[#0071e3] hover:underline"
                        onClick={() => {
                          setEditingId(record.id);
                          setForm(formFromRecord(record));
                        }}
                      >
                        編輯
                      </button>
                      <button
                        type="button"
                        className="font-bold text-slate-600 hover:underline"
                        onClick={() => setViewedId((current) => (current === record.id ? null : record.id))}
                      >
                        {viewedId === record.id ? "收起詳情" : "查看詳情"}
                      </button>
                    </div>

                    <button
                      type="button"
                      className="font-bold text-rose-600 hover:underline"
                      onClick={() => runAction(() => removeRecord(record.id), "刪除同步失敗，資料已保留，請重試。")}
                    >
                      刪除
                    </button>
                  </div>

                  {viewedId === record.id ? (
                    <div className="mt-3 rounded-lg bg-white p-3 border border-slate-100 text-xs leading-5 text-slate-600 space-y-1">
                      <p>作文：{record.essay || "尚未提供"}</p>
                      <p>建立：{new Date(record.createdAt).toLocaleString("zh-TW")}</p>
                      <p>最後更新：{record.updatedAt ? new Date(record.updatedAt).toLocaleString("zh-TW") : "尚未提供"}</p>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Official Calculation Sources Section */}
      <ScoreRuleSources currentDistrict={form.district} />
    </section>
  );
}
