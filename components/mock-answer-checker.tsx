"use client";

import { useMemo, useState } from "react";
import mockExamAnswersRaw from "@/content/schools/generated/mock-exam-answers.json";

export type MockExamAnswerRecord = {
  examId: string;
  year: string;
  examName: string;
  district: string;
  subject: string;
  questionNumber: string;
  answer: string;
  note: string;
};

const ALL_ANSWERS: readonly MockExamAnswerRecord[] = mockExamAnswersRaw;

export function MockAnswerChecker() {
  // Available exams
  const exams = useMemo(() => {
    const map = new Map<string, string>();
    for (const record of ALL_ANSWERS) {
      if (!map.has(record.examId)) {
        map.set(record.examId, record.examName);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, []);

  const [selectedExamId, setSelectedExamId] = useState<string>(
    () => exams[0]?.id || "mock-114-1"
  );

  // Available subjects for selected exam
  const subjects = useMemo(() => {
    const list = ALL_ANSWERS.filter((r) => r.examId === selectedExamId).map(
      (r) => r.subject
    );
    return Array.from(new Set(list));
  }, [selectedExamId]);

  const [selectedSubject, setSelectedSubject] = useState<string>("國文");

  // Questions for the current selection
  const currentQuestions = useMemo(() => {
    return ALL_ANSWERS.filter(
      (r) => r.examId === selectedExamId && r.subject === selectedSubject
    );
  }, [selectedExamId, selectedSubject]);

  // User input answers: questionNumber -> answer string
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [showGradeResult, setShowGradeResult] = useState(false);

  // Switch subject or exam resets user input
  const handleSelectExam = (examId: string) => {
    setSelectedExamId(examId);
    setUserAnswers({});
    setShowGradeResult(false);
  };

  const handleSelectSubject = (subj: string) => {
    setSelectedSubject(subj);
    setUserAnswers({});
    setShowGradeResult(false);
  };

  const handleAnswerChange = (qNum: string, val: string) => {
    setUserAnswers((prev) => ({ ...prev, [qNum]: val.toUpperCase().trim() }));
  };

  // Grade calculation
  const scoreResult = useMemo(() => {
    let correct = 0;
    let answered = 0;
    const details = [];
    for (const q of currentQuestions) {
      const userAns = userAnswers[q.questionNumber] || "";
      const isAnswered = Boolean(userAns);
      const isCorrect = isAnswered && userAns === q.answer.toUpperCase();
      if (isAnswered) answered += 1;
      if (isCorrect) correct += 1;
      details.push({
        ...q,
        userAns,
        isAnswered,
        isCorrect,
      });
    }
    return {
      total: currentQuestions.length,
      answered,
      correct,
      rate: answered > 0 ? Math.round((correct / currentQuestions.length) * 100) : 0,
      details,
    };
  }, [currentQuestions, userAnswers]);

  const currentExamName = exams.find((e) => e.id === selectedExamId)?.name || selectedExamId;

  return (
    <section className="mx-auto w-[min(1120px,calc(100%-32px))] py-8 space-y-6">
      {/* Header & Source Transparency Notice */}
      <div className="p-6 md:p-8 jshs-surface-card rounded-2xl bg-white border border-slate-200 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <p className="jshs-eyebrow text-blue-600 font-bold uppercase tracking-wider text-xs">
              真實 CSV 驅動 · 模擬考標準答案
            </p>
            <h2 className="mt-2 text-2xl font-black text-slate-900">
              📝 模擬考線上對答案
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600 max-w-2xl">
              直接讀取 <code className="bg-slate-100 text-slate-800 px-1.5 py-0.5 rounded text-xs font-mono">data/mock_exam_answers.csv</code>。
              在 GitHub 修改標準答案後，前台即時同步更新！
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="https://github.com/hsuray420/jshs/edit/main/data/mock_exam_answers.csv"
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 rounded-full text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition"
            >
              在 GitHub 編輯答案 CSV ↗
            </a>
          </div>
        </div>

        {/* Exam & Subject Switcher */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              選擇模考梯次
            </label>
            <select
              aria-label="選擇模考梯次"
              value={selectedExamId}
              onChange={(e) => handleSelectExam(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            >
              {exams.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              選擇考試科目
            </label>
            <div className="flex flex-wrap gap-2">
              {subjects.map((subj) => (
                <button
                  key={subj}
                  type="button"
                  onClick={() => handleSelectSubject(subj)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                    selectedSubject === subj
                      ? "bg-[#0071e3] text-white shadow-xs"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {subj}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Score Summary Bar if checked */}
        {showGradeResult && (
          <div className="mt-6 p-4 rounded-xl bg-blue-50 border border-blue-200 flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-blue-700 block">
                {currentExamName} · {selectedSubject} 作答結果
              </span>
              <span className="text-xl font-black text-slate-900 mt-1 block">
                答對 {scoreResult.correct} / {scoreResult.total} 題（答對率 {scoreResult.rate}%）
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowGradeResult(false)}
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50"
              >
                隱藏評分
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Answer Grid: Standard Answers & Instant Checking */}
      <div className="p-6 md:p-8 jshs-surface-card rounded-2xl bg-white border border-slate-200 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-lg font-bold text-slate-900 m-0">
              {selectedSubject} 標準答案清單（共 {currentQuestions.length} 題）
            </h3>
            <p className="text-xs text-slate-500 mt-1 mb-0">
              可在右側欄位填入你的答案，點選「立即對答案」自動核對對錯與答對題數。
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowGradeResult(true)}
              className="px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#0071e3] hover:bg-[#0077ed] transition shadow-xs cursor-pointer"
            >
              ✓ 立即對答案
            </button>
            {Object.keys(userAnswers).length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setUserAnswers({});
                  setShowGradeResult(false);
                }}
                className="px-3 py-2 rounded-full text-xs text-slate-500 hover:text-slate-800"
              >
                清除輸入
              </button>
            )}
          </div>
        </div>

        {/* Questions Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {scoreResult.details.map((q) => {
            const isIncorrect = showGradeResult && q.isAnswered && !q.isCorrect;
            const isCorrect = showGradeResult && q.isCorrect;

            return (
              <div
                key={q.questionNumber}
                className={`p-3 rounded-xl border text-xs transition ${
                  isCorrect
                    ? "bg-emerald-50 border-emerald-300"
                    : isIncorrect
                    ? "bg-rose-50 border-rose-300"
                    : "bg-slate-50/70 border-slate-200"
                }`}
              >
                <div className="flex items-center justify-between font-bold text-slate-700 mb-1.5">
                  <span>第 {q.questionNumber} 題</span>
                  <span className="font-mono text-blue-700 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200">
                    標準：{q.answer}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 mt-2">
                  <input
                    type="text"
                    aria-label={`第 ${q.questionNumber} 題你的答案`}
                    placeholder="你的答案"
                    value={userAnswers[q.questionNumber] || ""}
                    onChange={(e) => handleAnswerChange(q.questionNumber, e.target.value)}
                    maxLength={10}
                    className="w-full px-2 py-1 text-center rounded border border-slate-300 bg-white font-bold text-slate-900 focus:outline-none focus:border-blue-500 uppercase"
                  />
                </div>

                {q.note && (
                  <div className="mt-1.5 text-[10px] text-slate-400 truncate" title={q.note}>
                    {q.note}
                  </div>
                )}

                {showGradeResult && (
                  <div className="mt-1.5 font-bold text-[11px]">
                    {isCorrect && <span className="text-emerald-700">✓ 正確</span>}
                    {isIncorrect && (
                      <span className="text-rose-700">
                        ✕ 錯誤（正解 {q.answer}）
                      </span>
                    )}
                    {!q.isAnswered && <span className="text-slate-400">未作答</span>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
