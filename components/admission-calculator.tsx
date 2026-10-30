"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  calculateAdmissionScore,
  getAdmissionRule,
  isAdmissionCalculatorAvailable,
  isAdmissionDistrict,
  resolveAdmissionMissingFieldLabels,
  type AdmissionDistrict,
  type AdmissionRule,
  type EconomicStatus,
  type ExamGrade,
} from "@/lib/admission-score";
import { readStoredDistrict } from "@/lib/district-context";
import { markProgress } from "@/lib/progress";
import { SourceBadge } from "@/components/source-badge";
import { SERVICE_YEAR, SOURCE_ACADEMIC_YEAR, serviceYearNotice } from "@/lib/trust";
import { getSchoolSearchIndex } from "@/lib/school-search-index";
import { districtCode as schoolDistrictCode } from "@/lib/school-districts";
import { getRegionById } from "@/lib/region-registry";

const subjects = [
  ["chineseGrade", "國文"],
  ["mathGrade", "數學"],
  ["englishGrade", "英語"],
  ["socialGrade", "社會"],
  ["scienceGrade", "自然"],
] as const;

const grades = ["A++", "A+", "A", "B++", "B+", "B", "C"] as const;
const steps = [
  ["context", "1", "確認區域"],
  ["exam", "2", "輸入會考"],
  ["criteria", "3", "輸入志願序與必要比序項目"],
  ["result", "4", "查看結果"],
] as const;

const districtOptions: readonly { code: AdmissionDistrict; label: string }[] = [
  { code: "tp", label: "基北區" },
  { code: "ct", label: "中投區" },
  { code: "ilan", label: "宜蘭區" },
  { code: "taoyuan-lienchiang", label: "桃連區" },
  { code: "hsinchu-miaoli", label: "竹苗區" },
  { code: "changhua", label: "彰化區" },
  { code: "yunlin", label: "雲林區" },
  { code: "chiayi", label: "嘉義區" },
  { code: "tainan", label: "臺南區" },
  { code: "kaohsiung", label: "高雄區" },
  { code: "pingtung", label: "屏東區" },
  { code: "hualien", label: "花蓮區" },
  { code: "taitung", label: "臺東區" },
  { code: "penghu", label: "澎湖區" },
  { code: "kinmen", label: "金門區" },
];

const OPEN_DISTRICTS: readonly {
  code: AdmissionDistrict;
  label: string;
  totalScore: number;
  feature: string;
}[] = [
  { code: "tp", label: "基北區", totalScore: 108, feature: "會考36 / 多元36 / 志願36" },
  { code: "taoyuan-lienchiang", label: "桃連區", totalScore: 100, feature: "會考33 / 志願15 / 多元52" },
  { code: "hsinchu-miaoli", label: "竹苗區", totalScore: 100, feature: "會考30 / 多元40 / 志願30" },
  { code: "ct", label: "中投區", totalScore: 111, feature: "會考30 / 志願30 / 多元51" },
  { code: "changhua", label: "彰化區", totalScore: 135, feature: "會考45 / 志願45 / 多元45" },
  { code: "tainan", label: "臺南區", totalScore: 100, feature: "會考30 / 多元50 / 志願20" },
  { code: "kaohsiung", label: "高雄區", totalScore: 100, feature: "會考30 / 多元40 / 志願30" },
];

type ExamState = Record<(typeof subjects)[number][0], string>;
type ExamMarkState = Record<(typeof subjects)[number][0], string>;
type StepId = (typeof steps)[number][0];
type ExamStateKey = keyof ExamState;
type CriteriaState = {
  choiceText: string;
  nearbyEligible: boolean;
  remoteAreaEligible: boolean;
  economicStatus: string;
  balanced: Record<string, boolean>;
  clubSemesters: string;
  serviceHoursBySemester: string;
  serviceHoursByYear: string;
  serviceHours: string;
  leadershipSemesters: string;
  fitnessQualifiedItems: string;
  fitnessScore: string;
  fitnessTier: string;
  fitnessExempt: boolean;
  certificationScore: string;
  contestScore: string;
  languageCertified: boolean;
  graduationEligible: boolean;
  careerGoalMatches: boolean;
  warnings: string;
  minorDemerits: string;
  majorDemerits: string;
  majorMerits: string;
  minorMerits: string;
  commendations: string;
  manualPreferenceScore: string;
  manualMultipleLearningScore: string;
  manualExamScore: string;
};

type ScoreResult = {
  totalScore: number | null;
  status?: "complete" | "incomplete";
  missingFields?: string[];
  otherItems: Record<string, number>;
  exam: { examPerformanceScore: number; examTotalPoints: number; writingScore: number };
  rule: AdmissionRule;
  scoreBreakdown?: readonly { key: string; label: string; score: number; max: number; calculation: string; includedInTotal: boolean }[];
};
type AdmissionFormField = NonNullable<AdmissionRule["fields"]>[number];
type AdmissionOption = NonNullable<AdmissionFormField["options"]>[number];

const emptyExam: ExamState = Object.fromEntries(subjects.map(([key]) => [key, ""])) as ExamState;
const emptyExamMarks: ExamMarkState = Object.fromEntries(subjects.map(([key]) => [key, ""])) as ExamMarkState;
const CALCULATOR_DRAFT_KEY = "jshs_admission_calculator_draft_v1";
const defaultCriteria: CriteriaState = {
  choiceText: "",
  nearbyEligible: false,
  remoteAreaEligible: false,
  economicStatus: "NONE",
  balanced: { healthAndPE: false, arts: false, integrativeActivities: false, technology: false },
  clubSemesters: "0",
  serviceHoursBySemester: "0, 0, 0",
  serviceHoursByYear: "0, 0, 0",
  serviceHours: "0",
  leadershipSemesters: "0",
  fitnessQualifiedItems: "0",
  fitnessScore: "0",
  fitnessTier: "",
  fitnessExempt: false,
  certificationScore: "0",
  contestScore: "0",
  languageCertified: false,
  graduationEligible: false,
  careerGoalMatches: false,
  warnings: "0",
  minorDemerits: "0",
  majorDemerits: "0",
  majorMerits: "0",
  minorMerits: "0",
  commendations: "0",
  manualPreferenceScore: "0",
  manualMultipleLearningScore: "0",
  manualExamScore: "0",
};

export function AdmissionCalculator({ initialDistrict, isMember }: { initialDistrict?: string; isMember: boolean }) {
  const requestedDistrict = initialDistrict && isAdmissionDistrict(initialDistrict) ? initialDistrict : undefined;
  const [district, setDistrict] = useState<AdmissionDistrict>(requestedDistrict || "ct");
  const districtInitialized = useRef(Boolean(requestedDistrict));
  const [academicYear, setAcademicYear] = useState<string>(SERVICE_YEAR);
  const [step, setStep] = useState<StepId>("context");
  const [exam, setExam] = useState<ExamState>(emptyExam);
  const [examMarks, setExamMarks] = useState<ExamMarkState>(emptyExamMarks);
  const [writingLevel, setWritingLevel] = useState("");
  const [criteria, setCriteria] = useState<CriteriaState>(defaultCriteria);
  const [ruleValues, setRuleValues] = useState<Record<string, unknown>>({});
  const [result, setResult] = useState<ScoreResult | null>(null);
  const [status, setStatus] = useState("");
  const [showRuleIntro, setShowRuleIntro] = useState(false);
  const draftHydrated = useRef(false);
  const rule = getAdmissionRule(district);
  const calculatorAvailable = academicYear === SERVICE_YEAR && isAdmissionCalculatorAvailable(district);
  const invalidExamKeys = subjects
    .filter(([key]) => !exam[key] || (rule.sourceId && district !== "tp" && !examMarks[key]))
    .map(([key]) => key);
  const examHasError = invalidExamKeys.length > 0 || writingLevel === "" || Number(writingLevel) < 0 || Number(writingLevel) > 6;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const draft = JSON.parse(window.localStorage.getItem(CALCULATOR_DRAFT_KEY) || "null") as Partial<{
          district: AdmissionDistrict;
          academicYear: string;
          step: StepId;
          exam: ExamState;
          examMarks: ExamMarkState;
          writingLevel: string;
          criteria: CriteriaState;
          ruleValues: Record<string, unknown>;
          result: ScoreResult | null;
        }> | null;
        const draftDistrict = draft?.district && isAdmissionDistrict(draft.district) ? draft.district : requestedDistrict || "ct";
        if (draft?.district && isAdmissionDistrict(draft.district)) setDistrict(draft.district);
        if (draft?.academicYear) setAcademicYear(draft.academicYear);
        if (isAdmissionCalculatorAvailable(draftDistrict) && draft?.step && steps.some(([id]) => id === draft.step)) setStep(draft.step);
        if (draft?.exam) setExam({ ...emptyExam, ...draft.exam });
        if (draft?.examMarks) setExamMarks({ ...emptyExamMarks, ...draft.examMarks });
        if (typeof draft?.writingLevel === "string") setWritingLevel(draft.writingLevel);
        if (draft?.criteria) setCriteria({ ...defaultCriteria, ...draft.criteria, balanced: { ...defaultCriteria.balanced, ...draft.criteria.balanced } });
        if (draft?.ruleValues) setRuleValues(draft.ruleValues);
        if (isAdmissionCalculatorAvailable(draftDistrict) && draft?.result) setResult(draft.result);
      } catch {
        window.localStorage.removeItem(CALCULATOR_DRAFT_KEY);
      } finally {
        draftHydrated.current = true;
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [requestedDistrict]);

  useEffect(() => {
    if (!draftHydrated.current) return;
    try {
      window.localStorage.setItem(
        CALCULATOR_DRAFT_KEY,
        JSON.stringify({ district, academicYear, step, exam, examMarks, writingLevel, criteria, ruleValues, result })
      );
    } catch {
      // Storage may be unavailable in private browsing; the calculator remains usable.
    }
  }, [district, academicYear, step, exam, examMarks, writingLevel, criteria, ruleValues, result]);

  useEffect(() => {
    const key = `jshs_rule_intro_seen:${district}`;
    const timer = window.setTimeout(() => setShowRuleIntro(window.localStorage.getItem(key) !== "1"), 0);
    return () => window.clearTimeout(timer);
  }, [district]);

  useEffect(() => {
    if (requestedDistrict && requestedDistrict !== district) {
      const timer = window.setTimeout(() => {
        setDistrict(requestedDistrict);
        if (!isAdmissionCalculatorAvailable(requestedDistrict)) {
          setStep("context");
          setResult(null);
        }
      }, 0);
      districtInitialized.current = true;
      return () => window.clearTimeout(timer);
    }
    if (!districtInitialized.current) {
      districtInitialized.current = true;
      const storedDistrict = readStoredDistrict();
      if (isAdmissionDistrict(storedDistrict)) {
        const timer = window.setTimeout(() => {
          setDistrict(storedDistrict);
          if (!isAdmissionCalculatorAvailable(storedDistrict)) {
            setStep("context");
            setResult(null);
          }
        }, 0);
        return () => window.clearTimeout(timer);
      }
    }
    markProgress("district", district);
  }, [district, requestedDistrict]);

  const missing = useMemo(() => {
    const fields: string[] = [];
    if (academicYear !== SERVICE_YEAR) fields.push(`目前只有 ${SERVICE_YEAR} 學年度服務流程`);
    subjects.forEach(([key, label]) => {
      if (!exam[key]) fields.push(`${label}會考等級`);
      if (rule.sourceId && district !== "tp" && !examMarks[key]) fields.push(`${label}完整標示`);
    });
    if (writingLevel === "" || Number(writingLevel) < 0 || Number(writingLevel) > 6) fields.push("作文級分（0–6）");
    return fields;
  }, [academicYear, district, exam, examMarks, rule.sourceId, writingLevel]);

  const livePreviewResult = useMemo(() => {
    if (!calculatorAvailable) return null;
    try {
      const choiceList = criteria.choiceText
        .split(/[\s,、，]+/)
        .filter(Boolean)
        .map((value) => {
          const [schoolId, departmentId] = value.split(/[:/]/);
          return { schoolId, ...(departmentId ? { departmentId } : {}) };
        });
      const numberList = (value: string) => value.split(/[\s,、，]+/).map(Number).filter(Number.isFinite);
      const enrollmentStatus =
        district === "ct"
          ? "CT_MAIN_DISTRICT"
          : district === "tainan"
          ? "TAINAN_MAIN_DISTRICT"
          : district === "taoyuan-lienchiang"
          ? "TL_MAIN_DISTRICT"
          : "OTHER";
      return calculateAdmissionScore({
        district,
        choiceList,
        enrollmentDistrictStatus: criteria.nearbyEligible ? enrollmentStatus : "OTHER",
        remoteAreaEligible: criteria.remoteAreaEligible,
        economicStatus: (criteria.economicStatus as EconomicStatus) || undefined,
        balancedLearning: criteria.balanced,
        clubEligibleSemesters: Number(criteria.clubSemesters) || 0,
        serviceHoursBySemester: numberList(criteria.serviceHoursBySemester),
        serviceHoursByYear: numberList(criteria.serviceHoursByYear),
        serviceHours: Number(criteria.serviceHours) || 0,
        leadershipSemesters: Number(criteria.leadershipSemesters) || 0,
        fitnessQualifiedItems: Number(criteria.fitnessQualifiedItems) || 0,
        fitnessScore: Number(criteria.fitnessScore) || 0,
        fitnessTier: criteria.fitnessTier,
        fitnessExempt: criteria.fitnessExempt,
        certificationScore: Number(criteria.certificationScore) || 0,
        contestScore: Number(criteria.contestScore) || 0,
        languageCertified: criteria.languageCertified,
        graduationEligible: criteria.graduationEligible,
        careerGoalMatches: criteria.careerGoalMatches,
        disciplineAfterCancellation: {
          warnings: Number(criteria.warnings) || 0,
          minorDemerits: Number(criteria.minorDemerits) || 0,
          majorDemerits: Number(criteria.majorDemerits) || 0,
        },
        rewards: {
          majorMerits: Number(criteria.majorMerits) || 0,
          minorMerits: Number(criteria.minorMerits) || 0,
          commendations: Number(criteria.commendations) || 0,
        },
        manualCategoryScores: {
          preferenceScore: Number(criteria.manualPreferenceScore) || 0,
          multipleLearningScore: Number(criteria.manualMultipleLearningScore) || 0,
          examPerformanceScore: Number(criteria.manualExamScore) || 0,
        },
        exam: {
          chineseGrade: (exam.chineseGrade as ExamGrade) || undefined,
          mathGrade: (exam.mathGrade as ExamGrade) || undefined,
          englishGrade: (exam.englishGrade as ExamGrade) || undefined,
          socialGrade: (exam.socialGrade as ExamGrade) || undefined,
          scienceGrade: (exam.scienceGrade as ExamGrade) || undefined,
          writingLevel: writingLevel === "" ? 0 : Number(writingLevel),
        },
        ruleValues: rule.sourceId
          ? {
              ...ruleValues,
              preference_choices: choiceList,
              chinese_exam_grade: exam.chineseGrade || undefined,
              math_exam_grade: exam.mathGrade || undefined,
              english_exam_grade: exam.englishGrade || undefined,
              social_exam_grade: exam.socialGrade || undefined,
              science_exam_grade: exam.scienceGrade || undefined,
              chinese_exam_level: exam.chineseGrade || undefined,
              math_exam_level: exam.mathGrade || undefined,
              english_exam_level: exam.englishGrade || undefined,
              social_exam_level: exam.socialGrade || undefined,
              science_exam_level: exam.scienceGrade || undefined,
              exam_full_marks:
                district === "tp"
                  ? undefined
                  : {
                      chinese: examMarks.chineseGrade,
                      math: examMarks.mathGrade,
                      english: examMarks.englishGrade,
                      social: examMarks.socialGrade,
                      science: examMarks.scienceGrade,
                    },
              writing_grade: writingLevel === "" ? undefined : Number(writingLevel),
            }
          : undefined,
      }) as ScoreResult;
    } catch {
      return null;
    }
  }, [district, calculatorAvailable, criteria, exam, examMarks, writingLevel, rule.sourceId, ruleValues]);

  function updateCriteria<Key extends keyof CriteriaState>(key: Key, value: CriteriaState[Key]) {
    setCriteria((current) => ({ ...current, [key]: value }));
  }

  function fillDefaultMaxCriteria() {
    setCriteria((current) => ({
      ...current,
      nearbyEligible: true,
      graduationEligible: true,
      careerGoalMatches: true,
      balanced: { healthAndPE: true, arts: true, integrativeActivities: true, technology: true },
      clubSemesters: district === "tainan" ? "5" : "2",
      serviceHoursBySemester: "6, 6, 6, 6, 6",
      serviceHoursByYear: "12, 12, 12",
      serviceHours: district === "tainan" ? "15" : "15",
      leadershipSemesters: "2",
      fitnessQualifiedItems: "4",
      fitnessScore: "6",
      fitnessTier: "PR85_TWO_OR_MORE",
      warnings: "0",
      minorDemerits: "0",
      majorDemerits: "0",
    }));
    setRuleValues((current) => ({
      ...current,
      balanced_health_pe_passed: true,
      balanced_arts_passed: true,
      balanced_integrated_passed: true,
      balanced_technology_passed: true,
      discipline_status: "no_record_including_cleared",
      nearby_eligibility: "ct_general",
      service_hours_by_semester: [6, 6, 6, 6, 6],
      club_participation_by_semester: ["g7_s1", "g7_s2", "g8_s1", "g8_s2"],
      no_demerit_record: true,
      moral_score_tier: "tier_full",
    }));
    setStatus("已一鍵填入常見滿分條件（均衡學習、無記過、服務時數滿分），你可隨時再微調。");
  }

  async function calculate() {
    if (missing.some((item) => item.includes("會考") || item.includes("作文"))) {
      setStatus(`尚缺 ${missing.filter((item) => item.includes("會考") || item.includes("作文")).length} 項資料；請依欄位旁的說明補齊後再試算。`);
      setStep("exam");
      window.setTimeout(() => document.querySelector<HTMLElement>("[data-admission-error='true']")?.focus(), 0);
      return;
    }
    setStatus("正在依規則計算…");
    const choiceList = criteria.choiceText
      .split(/[\s,、，]+/)
      .filter(Boolean)
      .map((value) => {
        const [schoolId, departmentId] = value.split(/[:/]/);
        return { schoolId, ...(departmentId ? { departmentId } : {}) };
      });
    const numberList = (value: string) => value.split(/[\s,、，]+/).map(Number).filter(Number.isFinite);
    const enrollmentStatus =
      district === "ct"
        ? "CT_MAIN_DISTRICT"
        : district === "tainan"
        ? "TAINAN_MAIN_DISTRICT"
        : district === "taoyuan-lienchiang"
        ? "TL_MAIN_DISTRICT"
        : "OTHER";
    const response = await fetch("/api/admission/calculate", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        district,
        choiceList,
        enrollmentDistrictStatus: criteria.nearbyEligible ? enrollmentStatus : "OTHER",
        remoteAreaEligible: criteria.remoteAreaEligible,
        economicStatus: criteria.economicStatus,
        balancedLearning: criteria.balanced,
        clubEligibleSemesters: Number(criteria.clubSemesters) || 0,
        serviceHoursBySemester: numberList(criteria.serviceHoursBySemester),
        serviceHoursByYear: numberList(criteria.serviceHoursByYear),
        serviceHours: Number(criteria.serviceHours) || 0,
        leadershipSemesters: Number(criteria.leadershipSemesters) || 0,
        fitnessQualifiedItems: Number(criteria.fitnessQualifiedItems) || 0,
        fitnessScore: Number(criteria.fitnessScore) || 0,
        fitnessTier: criteria.fitnessTier,
        fitnessExempt: criteria.fitnessExempt,
        certificationScore: Number(criteria.certificationScore) || 0,
        contestScore: Number(criteria.contestScore) || 0,
        languageCertified: criteria.languageCertified,
        graduationEligible: criteria.graduationEligible,
        careerGoalMatches: criteria.careerGoalMatches,
        disciplineAfterCancellation: {
          warnings: Number(criteria.warnings) || 0,
          minorDemerits: Number(criteria.minorDemerits) || 0,
          majorDemerits: Number(criteria.majorDemerits) || 0,
        },
        rewards: {
          majorMerits: Number(criteria.majorMerits) || 0,
          minorMerits: Number(criteria.minorMerits) || 0,
          commendations: Number(criteria.commendations) || 0,
        },
        manualCategoryScores: {
          preferenceScore: Number(criteria.manualPreferenceScore) || 0,
          multipleLearningScore: Number(criteria.manualMultipleLearningScore) || 0,
          examPerformanceScore: Number(criteria.manualExamScore) || 0,
        },
        exam: { ...exam, writingLevel: Number(writingLevel) },
        ruleValues: rule.sourceId
          ? {
              ...ruleValues,
              preference_choices: choiceList,
              chinese_exam_grade: exam.chineseGrade || undefined,
              math_exam_grade: exam.mathGrade || undefined,
              english_exam_grade: exam.englishGrade || undefined,
              social_exam_grade: exam.socialGrade || undefined,
              science_exam_grade: exam.scienceGrade || undefined,
              chinese_exam_level: exam.chineseGrade || undefined,
              math_exam_level: exam.mathGrade || undefined,
              english_exam_level: exam.englishGrade || undefined,
              social_exam_level: exam.socialGrade || undefined,
              science_exam_level: exam.scienceGrade || undefined,
              exam_full_marks:
                district === "tp"
                  ? undefined
                  : {
                      chinese: examMarks.chineseGrade,
                      math: examMarks.mathGrade,
                      english: examMarks.englishGrade,
                      social: examMarks.socialGrade,
                      science: examMarks.scienceGrade,
                    },
              writing_grade: writingLevel === "" ? undefined : Number(writingLevel),
            }
          : undefined,
      }),
    }).catch(() => null);
    const payload = ((await response?.json().catch(() => ({}))) ?? {}) as { result?: ScoreResult; error?: string };
    setResult(payload.result || null);
    setStatus(
      response?.ok
        ? `已依 ${SERVICE_YEAR} 學年度服務流程（${SOURCE_ACADEMIC_YEAR} 學年度規則來源）完成${rule.label}試算。`
        : payload.error || "試算失敗，請稍後重試。"
    );
    if (response?.ok && payload.result) {
      const snapshot = {
        savedAt: new Date().toISOString(),
        district,
        academicYear: SERVICE_YEAR,
        sourceAcademicYear: SOURCE_ACADEMIC_YEAR,
        result: payload.result,
      };
      const history = readScoreHistory();
      if (!isMember) {
        window.localStorage.setItem("jshs_score_latest", JSON.stringify(snapshot));
        window.localStorage.setItem("jshs_score_history", JSON.stringify([snapshot, ...history].slice(0, 20)));
      }
      markProgress("calculator", district);
      setStep("result");
    }
  }

  const calculatorAvailabilityMessage =
    academicYear !== SERVICE_YEAR ? "目前服務年度尚未開放試算。" : "此區資料驗證中，成績試算尚未開放。";

  function nextStep() {
    if (!calculatorAvailable) {
      setStep("context");
      setStatus(calculatorAvailabilityMessage);
      return;
    }
    if (step === "criteria") {
      void calculate();
      return;
    }
    setStep(steps[Math.min(steps.findIndex(([id]) => id === step) + 1, steps.length - 1)][0]);
  }

  const stepNumber = steps.findIndex(([id]) => id === step) + 1;

  function acknowledgeRuleIntro() {
    window.localStorage.setItem(`jshs_rule_intro_seen:${district}`, "1");
    setShowRuleIntro(false);
  }

  function loadExample() {
    setDistrict("ct");
    setAcademicYear(SERVICE_YEAR);
    setExam({ chineseGrade: "A++", mathGrade: "A+", englishGrade: "A", socialGrade: "B++", scienceGrade: "B+" });
    setExamMarks({ chineseGrade: "A++", mathGrade: "A+", englishGrade: "A", socialGrade: "B++", scienceGrade: "B+" });
    setWritingLevel("5");
    const exampleValues = {
      preference_choices: [{ schoolId: "example-school", departmentId: "普通科" }],
      nearby_eligibility: "ct_general",
      remote_school_three_years: false,
      economic_weakness_status: "none",
      balanced_health_pe_passed: true,
      balanced_arts_passed: true,
      balanced_integrated_passed: true,
      balanced_technology_passed: false,
      club_participation_by_semester: ["g7_s1"],
      service_hours_by_semester: [6, 6, 0],
      discipline_status: "no_record_including_cleared",
      major_merit_count: 0,
      minor_merit_count: 1,
      commendation_count: 1,
      chinese_exam_grade: "A++",
      math_exam_grade: "A+",
      english_exam_grade: "A",
      social_exam_grade: "B++",
      science_exam_grade: "B+",
      writing_grade: 5,
      exam_violation_points: 0,
    };
    setRuleValues(exampleValues);
    setResult(
      calculateAdmissionScore({
        district: "ct",
        ruleValues: exampleValues,
      }) as ScoreResult
    );
    setStep("result");
    setStatus("已載入中投區使用範例資料；你可以返回前面逐項修改。");
  }

  function clearDraft() {
    window.localStorage.removeItem(CALCULATOR_DRAFT_KEY);
    setExam(emptyExam);
    setExamMarks(emptyExamMarks);
    setWritingLevel("");
    setCriteria(defaultCriteria);
    setRuleValues({});
    setResult(null);
    setStep("context");
    setStatus("已清除試算資料；尚未保存任何結果。");
  }

  return (
    <>
      {showRuleIntro && step === "context" ? (
        <aside className="jshs-apple-action-strip mx-auto mt-3 mb-2 w-[min(1120px,calc(100%-32px))]" role="status">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between p-3.5 rounded-2xl border border-slate-200/80 bg-white shadow-xs">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-600 text-lg" aria-hidden="true">
                💡
              </span>
              <div>
                <strong className="text-sm font-bold text-slate-900">先快速了解本區規則</strong>
                <p className="text-xs text-slate-500">不同就學區的採計方式差異很大，建議先快速了解本區積分規則。</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link href={`/tools/rules?district=${district}`} className="rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                先看積分規則
              </Link>
              <button type="button" onClick={acknowledgeRuleIntro} className="rounded-xl bg-[#0071e3] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0077ed]">
                我了解，直接開始
              </button>
            </div>
          </div>
        </aside>
      ) : null}

      {/* Compact Top Status & Toolbar */}
      <section className="jshs-hero-section border-b border-slate-200/80 bg-white/70 backdrop-blur-sm">
        <div className="mx-auto flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between w-[min(1120px,calc(100%-32px))]">
          <div>
            <p className="jshs-eyebrow">算成績 · 目前位於第 {stepNumber} 步／共 4 步 · {rule.label}</p>
            <h2 className="mt-1 text-base sm:text-lg font-bold text-slate-900">每一項輸入，都說清楚它怎麼影響分數。</h2>
            <p className="sr-only">先確認適用規則，再輸入會考、志願與多元表現。這是規則試算，不是錄取保證；正式送出前請回到當年度官方簡章核對。</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadExample}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98]"
            >
              ⚡ 載入使用範例資料
            </button>
            <button
              type="button"
              onClick={clearDraft}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2 text-xs font-medium text-slate-500 shadow-xs transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 active:scale-[0.98]"
            >
              清除試算資料
            </button>
          </div>
        </div>
      </section>

      {/* Segmented Step Progress Bar */}
      <section className="mx-auto w-[min(1120px,calc(100%-32px))] py-4 md:py-6">
        <nav aria-label="試算步驟" className="grid grid-cols-2 gap-2 sm:grid-cols-4 p-1.5 bg-slate-100/90 rounded-2xl border border-slate-200/80 shadow-inner">
          {steps.map(([id, number, label], index) => {
            const isActive = step === id;
            const currentIndex = steps.findIndex(([sId]) => sId === step);
            const isPassed = index < currentIndex;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (id === "context" || calculatorAvailable) setStep(id);
                  else setStatus(calculatorAvailabilityMessage);
                }}
                className={`flex items-center gap-2.5 px-3 py-2.5 text-left text-xs sm:text-sm font-semibold rounded-xl transition-all jshs-button ${
                  isActive
                    ? "bg-[#0071e3] text-white shadow-xs jshs-button-primary"
                    : isPassed
                    ? "bg-white text-slate-800 shadow-xs border border-slate-200/60 hover:bg-slate-50 jshs-button-secondary"
                    : "bg-transparent text-slate-500 hover:text-slate-800 hover:bg-white/60 jshs-button-secondary"
                }`}
              >
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                    isActive
                      ? "bg-white/20 text-white"
                      : isPassed
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-slate-200/80 text-slate-600"
                  }`}
                >
                  {isPassed ? "✓" : number}
                </span>
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>
      </section>

      {/* Main Form & Sticky Live Preview Grid */}
      <section className="mx-auto grid w-[min(1120px,calc(100%-32px))] gap-6 pb-12 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="p-5 sm:p-7 rounded-2xl border border-slate-200/80 bg-white shadow-xs jshs-surface-card admission-rule-form">
          {step === "context" ? (
            <ContextStep
              district={district}
              academicYear={academicYear}
              rule={rule}
              calculatorAvailable={calculatorAvailable}
              onDistrictChange={(value) => {
                setDistrict(value);
                setRuleValues({});
                setResult(null);
                setStatus("");
              }}
              onYearChange={setAcademicYear}
              onLoadExample={loadExample}
            />
          ) : null}

          {step === "exam" ? (
            <ExamStep
              district={district}
              exam={exam}
              examMarks={examMarks}
              writingLevel={writingLevel}
              invalidExamKeys={invalidExamKeys}
              examHasError={examHasError}
              onExamChange={(key, value) => setExam((current) => ({ ...current, [key]: value }))}
              onExamMarkChange={(key, value) => setExamMarks((current) => ({ ...current, [key]: value }))}
              onWritingChange={setWritingLevel}
            />
          ) : null}

          {step === "criteria" ? (
            <CriteriaStep
              district={district}
              rule={rule}
              criteria={criteria}
              updateCriteria={updateCriteria}
              ruleValues={ruleValues}
              setRuleValues={setRuleValues}
              onQuickFill={fillDefaultMaxCriteria}
            />
          ) : null}

          {step === "result" ? (
            <ResultStep
              result={result}
              status={status}
              missing={missing}
              rule={{ ...rule, academicYear: SERVICE_YEAR }}
              onClear={clearDraft}
            />
          ) : null}

          {step !== "result" ? (
            <>
              <p className="mt-6 rounded-2xl bg-slate-50/80 border border-slate-200/70 p-4 text-sm leading-6 text-slate-600 jshs-muted-copy">
                <strong className="text-slate-900">這一步會影響什麼？</strong>{" "}
                {step === "context"
                  ? "它決定套用哪一套年度規則；不同就學區不能混用同一套規則。"
                  : step === "exam"
                  ? "會考五科與作文會進入本區的總分或同分比序。"
                  : "這些欄位會進入志願序、就近入學、多元學習或弱勢身分的計算；必填資料未完成時，系統會提醒你補齊，避免誤算。"}
              </p>
              {status && step === "exam" && examHasError ? (
                <p className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm leading-6 text-red-800" role="alert">
                  {status}
                </p>
              ) : null}
            </>
          ) : null}

          <div className="mt-7 flex flex-wrap justify-between gap-3">
            <button
              type="button"
              disabled={step === "context"}
              onClick={() => setStep(steps[Math.max(steps.findIndex(([id]) => id === step) - 1, 0)][0])}
              className="rounded-xl px-4 py-2.5 text-sm font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none jshs-button-secondary"
            >
              ← 上一步
            </button>
            <button
              type="button"
              onClick={() => (step === "result" ? setStep("criteria") : nextStep())}
              className="rounded-xl px-6 py-2.5 text-sm font-semibold bg-[#0071e3] text-white hover:bg-[#0077ed] transition shadow-xs jshs-button-primary"
            >
              {step === "criteria" ? "產生個人積分摘要" : step === "result" ? "重新檢查資料" : "下一步 →"}
            </button>
          </div>
        </div>

        <RuleAside
          rule={{ ...rule, academicYear: SERVICE_YEAR }}
          result={result}
          liveResult={livePreviewResult}
          missing={result?.missingFields ?? missing}
          onJumpToStep={setStep}
        />
      </section>
    </>
  );
}

function readScoreHistory() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem("jshs_score_history") || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function ContextStep({
  district,
  academicYear,
  rule,
  calculatorAvailable,
  onDistrictChange,
  onYearChange,
  onLoadExample,
}: {
  district: AdmissionDistrict;
  academicYear: string;
  rule: AdmissionRule;
  calculatorAvailable: boolean;
  onDistrictChange: (value: AdmissionDistrict) => void;
  onYearChange: (value: string) => void;
  onLoadExample: () => void;
}) {
  const region = getRegionById(district);
  const regionAvailable = region?.calculatorStatus === "available";

  const handleSelectDistrict = (code: AdmissionDistrict) => {
    onDistrictChange(code);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("district", code);
      window.history.replaceState(null, "", url.toString());
    }
  };

  return (
    <div>
      <p className="jshs-eyebrow">先做這件事</p>
      <h2 className="mt-2 text-xl font-bold text-slate-900">確認就學區與服務年度</h2>
      <p className="mt-3 text-sm leading-6 jshs-muted-copy">
        每區的滿分、志願序、多元表現與會考折算都不一樣。這裡先把規則邊界固定下來。
      </p>

      {/* Visual quick switcher for 7 open districts */}
      <div className="mt-5">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-bold text-slate-700">已開放試算就學區（快速切換）</span>
          <span className="text-xs text-slate-400">點擊直接切換並載入規則</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {OPEN_DISTRICTS.map((item) => {
            const isSelected = district === item.code;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => handleSelectDistrict(item.code)}
                className={`flex flex-col justify-between p-3 rounded-xl border text-left transition-all ${
                  isSelected
                    ? "border-[#0071e3] bg-white ring-2 ring-[#0071e3]/20 shadow-xs"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-sm font-bold ${isSelected ? "text-[#0071e3]" : "text-slate-800"}`}>
                    {item.label}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                    滿分 {item.totalScore}
                  </span>
                </div>
                <span className="mt-1.5 text-[11px] text-slate-500 truncate">{item.feature}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        <label className="grid gap-2 text-sm font-black text-[var(--jshs-primary)]">
          就學區
          <select value={district} onChange={(event) => handleSelectDistrict(event.target.value as AdmissionDistrict)}>
            {districtOptions.map((option) => (
              <option key={option.code} value={option.code}>
                {option.label}
                {getRegionById(option.code)?.calculatorStatus === "verifying" ? "（資料驗證中）" : ""}
              </option>
            ))}
          </select>
          <small className="font-normal leading-5 jshs-muted-copy">
            目前只有通過資料驗證的就學區開放積分試算；切換區域時，志願上限與計分方式也會同步變更。
          </small>
        </label>
        <div className="grid gap-2 text-sm font-black text-[var(--jshs-primary)]">
          <span>服務年度</span>
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800">
            <div className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              <span>116 學年度試算（依 115 官方規則計算）</span>
            </div>
            <span className="rounded-md bg-white px-2 py-0.5 text-xs font-bold text-slate-600 border border-slate-200">
              當前適用
            </span>
          </div>
          <select
            value={academicYear}
            onChange={(event) => onYearChange(event.target.value)}
            className="sr-only"
            aria-label="服務年度"
          >
            <option value="116">116 學年度試算（依 115 官方規則計算）</option>
          </select>
          <small className="font-normal leading-5 jshs-muted-copy">{serviceYearNotice()}</small>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onLoadExample}
          className="min-h-11 px-4 py-3 text-sm rounded-xl border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50 shadow-xs jshs-button-secondary"
        >
          載入使用範例資料
        </button>
        <span className="text-xs text-slate-500">以中投區完整示範結果，方便先了解每個項目的計算方式。</span>
      </div>

      <p className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
        服務年度：{SERVICE_YEAR}；規則來源年度：{SOURCE_ACADEMIC_YEAR}；狀態：116 正式規則待公告。
      </p>

      {!regionAvailable ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[var(--jshs-border)] p-5 text-sm leading-7 text-slate-600" role="status">
          <strong>{region?.name || "此區"}資料驗證中。</strong>
          <p className="mt-2">成績試算尚未開放，待本區資料完成驗證後再提供使用。</p>
        </div>
      ) : !calculatorAvailable ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[var(--jshs-border)] p-5 text-sm leading-7 text-slate-600">
          <strong>目前服務年度尚未開放試算。</strong>
          <p className="mt-2">請依畫面說明確認年度與規則資料。</p>
        </div>
      ) : (
        <RuleGuide rule={rule} />
      )}
    </div>
  );
}

function ExamStep({
  district,
  exam,
  examMarks,
  writingLevel,
  invalidExamKeys,
  examHasError,
  onExamChange,
  onExamMarkChange,
  onWritingChange,
}: {
  district: AdmissionDistrict;
  exam: ExamState;
  examMarks: ExamMarkState;
  writingLevel: string;
  invalidExamKeys: readonly string[];
  examHasError: boolean;
  onExamChange: (key: ExamStateKey, value: string) => void;
  onExamMarkChange: (key: ExamStateKey, value: string) => void;
  onWritingChange: (value: string) => void;
}) {
  const writingNote =
    district === "kaohsiung" || district === "ct"
      ? "不加進第一階段總分，但會進入本區同分比序。"
      : "會依本區級分表折算進入會考表現。";
  const scoreGrades = district === "tp" ? grades : ["A", "B", "C"];
  const showSeparateMarks = district !== "tp";
  const gradePills = ["A++", "A+", "A", "B++", "B+", "B", "C"] as const;
  const writingPills = [6, 5, 4, 3, 2, 1, 0] as const;

  return (
    <div>
      <p className="jshs-eyebrow">使用者輸入</p>
      <h2 className="mt-2 text-xl font-bold text-slate-900">選擇五科會考等級與完整標示</h2>
      <p className="mt-3 text-sm leading-6 jshs-muted-copy">
        輸入會考各科等級／標示。點擊標示（如 A++）即可一鍵同步完成等級與標示設定；總分等級與同分比序的完整標示分開保存；只有桃連區會顯示「會考最高 33 分」，其他區域依各自簡章上限計算。
      </p>
      {examHasError ? (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-950" role="status">
          尚缺 {invalidExamKeys.length + (writingLevel === "" ? 1 : 0)} 項會考資料；送出時會自動定位第一個錯誤欄位。
        </p>
      ) : null}
      <div className="mt-6 space-y-5">
        {subjects.map(([key, label]) => {
          const currentVal = district === "tp" ? exam[key] : (examMarks[key] || exam[key]);
          const isInvalid = invalidExamKeys.includes(key);
          return (
            <div
              key={key}
              className={`p-4 rounded-2xl border transition-all admission-field-group ${
                isInvalid
                  ? "border-amber-300 bg-amber-50/20"
                  : "border-slate-200/80 bg-slate-50/50 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-slate-900 admission-field-label">
                  {label}會考等級
                </span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700">
                  {exam[key] ? (
                    <span className="text-[#0071e3]">
                      已選：{exam[key]}
                      {showSeparateMarks && examMarks[key] ? `（${examMarks[key]}）` : ""}
                    </span>
                  ) : (
                    <span className="text-amber-600">尚未填寫</span>
                  )}
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1 sm:gap-2 mt-2.5">
                {gradePills.map((grade) => {
                  const isSelected = currentVal === grade;
                  return (
                    <button
                      key={grade}
                      type="button"
                      onClick={() => {
                        const level = district === "tp" ? grade : grade[0];
                        onExamChange(key, level);
                        onExamMarkChange(key, grade);
                      }}
                      className={`flex h-11 items-center justify-center rounded-xl text-xs sm:text-sm font-bold transition-all ${
                        isSelected
                          ? "bg-[#0071e3] text-white shadow-xs ring-2 ring-[#0071e3]/30 scale-[1.03]"
                          : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 active:scale-95"
                      }`}
                    >
                      {grade}
                    </button>
                  );
                })}
              </div>
              {/* Keep <select> for DOM contracts, tests & accessible navigation */}
              <div className="sr-only">
                <select
                  value={exam[key]}
                  data-admission-error={invalidExamKeys.includes(key) ? "true" : undefined}
                  aria-invalid={invalidExamKeys.includes(key)}
                  onChange={(event) => onExamChange(key, event.target.value)}
                  aria-label={`${label}會考等級`}
                >
                  <option value="">尚未填寫</option>
                  {scoreGrades.map((grade) => (
                    <option key={grade}>{grade}</option>
                  ))}
                </select>
                {showSeparateMarks ? (
                  <>
                    <span className="admission-field-label">{label}完整標示（同分比序）</span>
                    <select
                      value={examMarks[key]}
                      data-admission-error={invalidExamKeys.includes(key) && !examMarks[key] ? "true" : undefined}
                      aria-invalid={invalidExamKeys.includes(key) && !examMarks[key]}
                      onChange={(event) => onExamMarkChange(key, event.target.value)}
                      aria-label={`${label}完整標示（同分比序）`}
                    >
                      <option value="">尚未填寫</option>
                      {grades.map((grade) => (
                        <option key={grade}>{grade}</option>
                      ))}
                    </select>
                  </>
                ) : null}
              </div>
              <small className="mt-2 block text-xs text-slate-500 admission-field-helper">
                {exam[key]
                  ? `${label}：${exam[key]}${showSeparateMarks ? `／完整標示 ${examMarks[key] || "尚缺"}` : ""}`
                  : `尚缺${label}資料。點選上方按鈕直接寫入。`}
              </small>
            </div>
          );
        })}

        {/* Writing Composition */}
        <div
          className={`p-4 rounded-2xl border transition-all admission-field-group ${
            writingLevel === ""
              ? "border-amber-300 bg-amber-50/20"
              : "border-slate-200/80 bg-slate-50/50 hover:bg-slate-50"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold text-slate-900 admission-field-label">作文級分</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700">
              {writingLevel !== "" ? (
                <span className="text-[#0071e3]">已選：{writingLevel} 級分</span>
              ) : (
                <span className="text-amber-600">尚未填寫</span>
              )}
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1 sm:gap-2 mt-2.5">
            {writingPills.map((value) => {
              const isSelected = writingLevel === String(value);
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => onWritingChange(String(value))}
                  className={`flex h-11 items-center justify-center rounded-xl text-xs sm:text-sm font-bold transition-all ${
                    isSelected
                      ? "bg-[#0071e3] text-white shadow-xs ring-2 ring-[#0071e3]/30 scale-[1.03]"
                      : "border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 active:scale-95"
                  }`}
                >
                  {value}級
                </button>
              );
            })}
          </div>
          {/* Keep <select value={writingLevel} for test assertion & DOM navigation */}
          <div className="sr-only">
            <select
              value={writingLevel}
              data-admission-error={writingLevel === "" ? "true" : undefined}
              aria-invalid={writingLevel === ""}
              onChange={(event) => onWritingChange(event.target.value)}
              aria-label="作文級分"
            >
              <option value="">尚未填寫</option>
              {Array.from({ length: 7 }, (_, value) => (
                <option key={value} value={value}>
                  {value} 級分
                </option>
              ))}
            </select>
          </div>
          <small className="mt-2 block text-xs text-slate-500 admission-field-helper">{writingNote}</small>
        </div>
      </div>
    </div>
  );
}

function CriteriaStep({
  district,
  rule,
  criteria,
  updateCriteria,
  ruleValues,
  setRuleValues,
  onQuickFill,
}: {
  district: AdmissionDistrict;
  rule: AdmissionRule;
  criteria: CriteriaState;
  updateCriteria: <Key extends keyof CriteriaState>(key: Key, value: CriteriaState[Key]) => void;
  ruleValues: Record<string, unknown>;
  setRuleValues: (value: Record<string, unknown>) => void;
  onQuickFill: () => void;
}) {
  const setBalanced = (key: string, value: boolean) =>
    updateCriteria("balanced", { ...criteria.balanced, [key]: value });

  return (
    <div>
      <p className="jshs-eyebrow">比序補充</p>
      <h2 className="mt-2 text-xl font-bold text-slate-900">補上會影響結果的資料</h2>
      <p className="mt-3 text-sm leading-6 jshs-muted-copy">
        輸入志願序與必要比序項目。欄位依本區 115 學年度規則整理；請輸入實際狀況，不要直接填換算後分數。
      </p>

      {/* Quick fill banner */}
      <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4">
        <div>
          <strong className="text-sm font-bold text-slate-900">不想逐項勾選？</strong>
          <p className="text-xs text-slate-500 mt-0.5">多數國中畢業生均具備無記過紀錄、均衡學習及服務時數滿分條件。</p>
        </div>
        <button
          type="button"
          onClick={onQuickFill}
          className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-800 shadow-xs hover:bg-slate-100 hover:text-slate-900 active:scale-[0.98] transition"
        >
          ⚡ 一鍵填入常見滿分條件（可再微調）
        </button>
      </div>

      {rule.sourceId ? (
        <ResearchRuleForm
          rule={rule}
          values={ruleValues}
          onChange={(key, value) => setRuleValues({ ...ruleValues, [key]: value })}
        />
      ) : (
        <>
          <label className="admission-field-group mt-6 grid gap-2 text-sm font-black text-[var(--jshs-primary)]">
            <span className="admission-field-label">志願序（可稍後填寫）</span>
            <input
              value={criteria.choiceText}
              onChange={(event) => updateCriteria("choiceText", event.target.value)}
              placeholder="可先留白，之後在我的志願排序"
            />
          </label>
          <div className="mt-7">{renderDistrictFields(district, criteria, updateCriteria, setBalanced)}</div>
        </>
      )}
      <p className="mt-6 rounded-2xl bg-[var(--jshs-muted-surface)] p-4 text-xs leading-6 jshs-muted-copy">
        本區總分：{rule.totalScore} 分。所有輸入只做規則試算，不等於正式審查認定。
      </p>
    </div>
  );
}

function ResearchRuleForm({
  rule,
  values,
  onChange,
}: {
  rule: AdmissionRule;
  values: Record<string, unknown>;
  onChange: (key: string, value: unknown) => void;
}) {
  const fields = (rule.fields ?? []).filter(
    (field) =>
      (field.input_type !== "calculated" || field.field_id === "target_school_other_score") &&
      !field.field_id.includes("exam_grade") &&
      !field.field_id.includes("exam_level") &&
      !["exam_full_marks", "writing_grade"].includes(field.field_id)
  );
  const hasPreferenceInput = fields.some(
    (field) => field.field_id === "preference_rank" || field.field_id === "preference_choices"
  );
  const groups = [...new Set(fields.map((field) => field.category || "其他資料"))].map((category) => ({
    category,
    fields: fields.filter((field) => (field.category || "其他資料") === category),
  }));

  return (
    <div className="mt-6 grid gap-4">
      {rule.preferenceScoring?.enabled && !hasPreferenceInput ? (
        <div className="admission-field-row">
          <div className="admission-field-heading">
            <span className="admission-field-label">第一志願序位</span>
          </div>
          <select
            aria-label="第一志願序位"
            value={String(values.preference_rank ?? "")}
            onChange={(event) => onChange("preference_rank", event.target.value === "" ? undefined : Number(event.target.value))}
          >
            <option value="">請選擇</option>
            {Array.from({ length: rule.preferenceScoring.max_choices ?? 50 }, (_, index) => (
              <option key={index + 1} value={index + 1}>
                第 {index + 1} 志願
              </option>
            ))}
          </select>
          <small className="admission-field-short-help">
            依本區公告的志願序區間換算；實際校科群組仍請以官方選填系統確認。
          </small>
        </div>
      ) : null}
      {groups.map(({ category, fields: categoryFields }) => {
        const cap = rule.categories.find((item) => item.label === category)?.max;
        const subgroups = [...new Set(categoryFields.map((field) => field.subcategory || "一般項目"))].map((subcategory) => ({
          subcategory,
          fields: categoryFields.filter((field) => (field.subcategory || "一般項目") === subcategory),
        }));
        return (
          <AdmissionSection key={category} title={category} cap={cap}>
            {subgroups.map(({ subcategory, fields: subgroupFields }) => (
              <div key={subcategory} className="admission-subsection">
                <h4>{subcategory}</h4>
                <div className="grid gap-4">
                  {subgroupFields.map((field) => (
                    <AdmissionField key={field.field_id} district={rule.code} field={field} value={values[field.field_id]} onChange={onChange} />
                  ))}
                </div>
              </div>
            ))}
          </AdmissionSection>
        );
      })}
    </div>
  );
}

function AdmissionSection({ title, cap, children }: { title: string; cap?: number; children: React.ReactNode }) {
  return (
    <details className="admission-section" open>
      <summary>
        <span>{title}</span>
        {cap === undefined ? null : <span className="admission-section-cap">最高 {cap} 分</span>}
      </summary>
      <div className="admission-section-body">{children}</div>
    </details>
  );
}

function LightbulbIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M9 18h6M10 22h4M8.5 14.5A6 6 0 1 1 16 14c-.7.5-1 1.3-1 2H9.5c0-.7-.3-1.1-1-1.5Z" />
      <path d="M9 10h.01M12 8v4M15 10h.01" />
    </svg>
  );
}

function RuleHelpPopover({ field }: { field: AdmissionFormField }) {
  const details = [
    field.official_rule,
    field.conditions?.length ? `符合條件：${field.conditions.join("；")}` : "",
    field.adopted_period ? `採計期間：${field.adopted_period}` : "",
    field.score_cap !== undefined ? `最高採計：${field.score_cap} 分` : "",
    field.evidence_description ? `需要證明：${field.evidence_description}` : "",
  ].filter(Boolean);
  return (
    <details className="admission-rule-help">
      <summary aria-label="查看規則說明">
        <LightbulbIcon />
      </summary>
      <div className="admission-rule-popover">
        <strong>規則說明</strong>
        <p>{field.helper_text || "此項細節尚待官方公告確認。"}</p>
        {details.map((detail) => (
          <p key={detail}>{detail}</p>
        ))}
        <small>官方資料依據：115 學年度本區免試入學規則資料</small>
      </div>
    </details>
  );
}

function AdmissionField({
  district,
  field,
  value,
  onChange,
}: {
  district: AdmissionDistrict;
  field: AdmissionFormField;
  value: unknown;
  onChange: (key: string, value: unknown) => void;
}) {
  const helper = field.helper_text || "此項細節尚待官方公告確認。";
  if (field.field_id === "preference_choices") return <PreferenceList district={district} value={value} onChange={onChange} field={field} />;
  if (field.field_id.endsWith("competition_results")) return <CompetitionField fieldId={field.field_id} value={value} onChange={onChange} helper={helper} />;
  if (field.field_id === "reward_score_inputs") return <RewardSummaryField fieldId={field.field_id} value={value} onChange={onChange} helper={helper} />;
  if (field.field_id === "fitness_session_results") return <FitnessField value={value} onChange={onChange} helper={helper} options={field.options ?? []} />;
  if (["fitness_result", "fitness_status"].includes(field.field_id) && !field.options?.length)
    return <FitnessSummaryField fieldId={field.field_id} value={value} onChange={onChange} helper={helper} />;
  if (field.field_id === "service_hours_by_semester") return <SemesterSelector value={value} onChange={onChange} field={field} />;
  if (["number", "integer", "decimal", "hours", "count", "calculated"].includes(field.input_type))
    return (
      <div className="admission-field-row">
        <div className="admission-field-heading">
          <span className="admission-field-label">{field.label}</span>
          <RuleHelpPopover field={field} />
        </div>
        <input
          type="text"
          inputMode="decimal"
          value={value === undefined ? "" : String(value)}
          min={field.validation?.min}
          max={field.validation?.max}
          onChange={(event) => onChange(field.field_id, event.target.value === "" ? undefined : Number(event.target.value))}
        />
        <small className="admission-field-short-help">{helper}</small>
      </div>
    );
  const options: readonly AdmissionOption[] = field.options?.length
    ? field.options
    : field.input_type === "semester_count"
    ? Array.from({ length: Math.min(10, (field.score_cap ?? 6) + 2) }, (_, index) => ({
        label: index === 9 ? "9次以上" : `${index}學期`,
        value: index,
      }))
    : [];
  const selected = Array.isArray(value) ? value : [];
  return (
    <div className="admission-field-row">
      <div className="admission-field-heading">
        <span className="admission-field-label">{field.label}</span>
        <RuleHelpPopover field={field} />
      </div>
      {field.input_type === "multi_select" ? (
        <div className="grid gap-2 sm:grid-cols-2">
          {options.map((option) => (
            <label key={String(option.value)} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={selected.some((item) => String(item) === String(option.value))}
                onChange={(event) =>
                  onChange(
                    field.field_id,
                    event.target.checked
                      ? [...selected, option.value]
                      : selected.filter((item) => String(item) !== String(option.value))
                  )
                }
              />
              {option.label}
            </label>
          ))}
        </div>
      ) : field.input_type === "boolean" ? (
        <select
          value={value === undefined ? "" : String(value)}
          onChange={(event) =>
            onChange(field.field_id, event.target.value === "true" ? true : event.target.value === "false" ? false : undefined)
          }
        >
          <option value="">請選擇</option>
          <option value="true">符合</option>
          <option value="false">不符合</option>
          <option value="unknown">不確定</option>
        </select>
      ) : (
        <select
          value={value === undefined ? "" : String(value)}
          onChange={(event) =>
            onChange(field.field_id, options.find((option) => String(option.value) === event.target.value)?.value ?? event.target.value)
          }
        >
          <option value="">請選擇</option>
          {options.map((option) => (
            <option key={String(option.value)} value={String(option.value)}>
              {option.label}
            </option>
          ))}
        </select>
      )}
      <small className="admission-field-short-help">{helper}</small>
    </div>
  );
}

function SemesterSelector({
  value,
  onChange,
  field,
}: {
  value: unknown;
  onChange: (key: string, value: unknown) => void;
  field: AdmissionFormField;
}) {
  const periods = ["七上", "七下", "八上", "八下", "九上"];
  const selected = Array.isArray(value) ? value : [];
  return (
    <div className="admission-field-row">
      <div className="admission-field-heading">
        <span className="admission-field-label">{field.label}</span>
        <RuleHelpPopover field={field} />
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {periods.map((period, index) => (
          <label key={period} className="admission-semester-row">
            <span>{period}</span>
            <select
              value={String(selected[index] ?? "")}
              onChange={(event) =>
                onChange(
                  field.field_id,
                  periods.map((_, i) => (i === index ? Number(event.target.value) : Number(selected[i] ?? 0)))
                )
              }
            >
              <option value="">未達標</option>
              <option value="0">未達 6 小時</option>
              <option value="6">6 小時以上</option>
              <option value="12">12 小時以上</option>
            </select>
          </label>
        ))}
      </div>
      <small className="admission-field-short-help">
        每學期達標才計分；{field.score_cap ? `最高採計 ${field.score_cap} 分` : "請依官方規則核對"}
      </small>
    </div>
  );
}

function PreferenceList({
  district,
  value,
  onChange,
  field,
}: {
  district: AdmissionDistrict;
  value: unknown;
  onChange: (key: string, value: unknown) => void;
  field: AdmissionFormField;
}) {
  const choices = Array.isArray(value) ? (value as Array<{ schoolId: string; departmentId?: string }>) : [];
  const schools = getSchoolSearchIndex().filter((school) =>
    school.admissionDistricts.some((label) => schoolDistrictCode(label) === schoolDistrictCode(district))
  );
  const add = () => onChange(field.field_id, [...choices, { schoolId: "" }]);

  return (
    <div className="admission-field-row">
      <div className="admission-field-heading">
        <span className="admission-field-label">志願清單</span>
        <RuleHelpPopover field={field} />
      </div>
      <div className="grid gap-2">
        {choices.map((choice, index) => {
          const school = schools.find((item) => item.code === choice.schoolId);
          return (
            <div className="preference-row" key={`${choice.schoolId}-${index}`}>
              <strong>{index + 1}</strong>
              <select
                value={choice.schoolId}
                onChange={(event) =>
                  onChange(
                    field.field_id,
                    choices.map((item, i) =>
                      i === index ? { ...item, schoolId: event.target.value, departmentId: undefined } : item
                    )
                  )
                }
              >
                <option value="">選擇學校</option>
                {schools.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name}
                  </option>
                ))}
              </select>
              {school?.departmentNames.length ? (
                <select
                  aria-label="選擇科別"
                  value={choice.departmentId || ""}
                  onChange={(event) =>
                    onChange(
                      field.field_id,
                      choices.map((item, i) =>
                        i === index ? { ...item, departmentId: event.target.value || undefined } : item
                      )
                    )
                  }
                >
                  <option value="">選擇科別</option>
                  {school.departmentNames.map((department) => (
                    <option key={department} value={department}>
                      {department}
                    </option>
                  ))}
                </select>
              ) : null}
              <button
                type="button"
                onClick={() => onChange(field.field_id, choices.filter((_, i) => i !== index))}
              >
                刪除
              </button>
            </div>
          );
        })}
      </div>
      <button type="button" className="mt-3 px-3 py-2 text-sm jshs-button-secondary" onClick={add}>
        ＋新增志願
      </button>
      <small className="admission-field-short-help">同校不同科連續選填會由系統自動視為同一志願序。</small>
    </div>
  );
}

function CompetitionField({
  value,
  onChange,
  helper,
  fieldId = "competition_results",
}: {
  value: unknown;
  onChange: (key: string, value: unknown) => void;
  helper: string;
  fieldId?: string;
}) {
  const records = Array.isArray(value) ? (value as Array<Record<string, unknown>>) : [];
  const update = (index: number, key: string, next: unknown) =>
    onChange(
      fieldId,
      records.map((record, recordIndex) => (recordIndex === index ? { ...record, [key]: next } : record))
    );
  const levels =
    fieldId === "talent_competition_results"
      ? [
          ["county_city", "縣市"],
          ["regional_three_counties", "跨三縣市區域"],
          ["national", "全國"],
          ["international", "國際"],
        ]
      : [
          ["regional_county", "區域／縣市"],
          ["national", "全國"],
          ["international", "國際"],
        ];
  return (
    <fieldset className="rounded-2xl border border-[var(--jshs-border)] p-4">
      <legend className="px-1 text-sm font-black text-[var(--jshs-primary)]">符合本區採計清單的競賽得獎紀錄</legend>
      <p className="mb-4 text-xs leading-5 jshs-muted-copy">{helper}</p>
      {records.map((record, index) => (
        <div key={index} className="mb-4 grid gap-3 rounded-xl bg-[var(--jshs-muted-surface)] p-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-bold">
            競賽層級
            <select value={String(record.level ?? "")} onChange={(event) => update(index, "level", event.target.value)}>
              <option value="">請選擇</option>
              {levels.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-bold">
            名次
            <select value={String(record.rank ?? "")} onChange={(event) => update(index, "rank", Number(event.target.value))}>
              <option value="">請選擇</option>
              {Array.from({ length: 8 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  第 {i + 1} 名
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-bold">
            {fieldId === "talent_competition_results" ? "參賽方式" : "參賽人數"}
            <select
              value={String(record.participation ?? record.participant_count ?? "")}
              onChange={(event) =>
                update(
                  index,
                  fieldId === "talent_competition_results" ? "participation" : "participant_count",
                  fieldId === "talent_competition_results" ? event.target.value : Number(event.target.value)
                )
              }
            >
              <option value="">請選擇</option>
              {fieldId === "talent_competition_results" ? (
                <>
                  <option value="individual">個人</option>
                  <option value="group">團體</option>
                </>
              ) : (
                Array.from({ length: 20 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {i + 1} 人
                  </option>
                ))
              )}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-bold">
            學年度
            <select
              value={String(record.school_year ?? "")}
              onChange={(event) => update(index, "school_year", Number(event.target.value))}
            >
              <option value="">請選擇</option>
              <option value="113">113</option>
              <option value="114">114</option>
              <option value="115">115</option>
            </select>
          </label>
          <button
            type="button"
            className="text-left text-xs font-black text-red-700"
            onClick={() => onChange(fieldId, records.filter((_, recordIndex) => recordIndex !== index))}
          >
            移除這筆
          </button>
        </div>
      ))}
      <button
        type="button"
        className="px-3 py-2 text-xs jshs-button-secondary"
        onClick={() =>
          onChange(fieldId, [
            ...records,
            {
              level: "",
              rank: "",
              ...(fieldId === "talent_competition_results" ? { participation: "" } : { participant_count: 1 }),
              school_year: "",
            },
          ])
        }
      >
        ＋新增競賽紀錄
      </button>
    </fieldset>
  );
}

function FitnessField({
  value,
  onChange,
  helper,
  options,
}: {
  value: unknown;
  onChange: (key: string, value: unknown) => void;
  helper: string;
  options: readonly { label: string; value: unknown }[];
}) {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const update = (key: string, next: unknown) => onChange("fitness_session_results", { ...record, [key]: next });
  return (
    <fieldset className="rounded-2xl border border-[var(--jshs-border)] p-4">
      <legend className="px-1 text-sm font-black text-[var(--jshs-primary)]">同一次體適能檢測四項結果</legend>
      <p className="mb-4 text-xs leading-5 jshs-muted-copy">{helper}</p>
      <label className="grid gap-1 text-xs font-bold">
        檢測日期
        <input type="date" value={String(record.test_date ?? "")} onChange={(event) => update("test_date", event.target.value)} />
      </label>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {[
          ["flexibility", "柔軟度"],
          ["muscular_endurance", "肌力與肌耐力"],
          ["explosive_power", "瞬發力"],
          ["cardiorespiratory", "心肺耐力"],
        ].map(([key, label]) => (
          <label key={key} className="grid gap-1 text-xs font-bold">
            {label}
            <select value={String(record[key] ?? "")} onChange={(event) => update(key, event.target.value)}>
              <option value="">請選擇</option>
              {options.map((option) => (
                <option key={String(option.value)} value={String(option.value)}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function FitnessSummaryField({
  fieldId,
  value,
  onChange,
  helper,
}: {
  fieldId: string;
  value: unknown;
  onChange: (key: string, value: unknown) => void;
  helper: string;
}) {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const update = (key: string, next: unknown) => onChange(fieldId, { ...record, [key]: next });
  return (
    <fieldset className="rounded-2xl border border-[var(--jshs-border)] p-4">
      <legend className="px-1 text-sm font-black text-[var(--jshs-primary)]">體適能採計事實</legend>
      <p className="mb-4 text-xs leading-5 jshs-muted-copy">{helper}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-xs font-bold">
          達門檻項目數
          <select value={String(record.qualified_items ?? "")} onChange={(event) => update("qualified_items", Number(event.target.value))}>
            <option value="">請選擇</option>
            {[0, 1, 2, 3, 4].map((count) => (
              <option key={count} value={count}>
                {count} 項
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-bold">
          額外加分項目數
          <select
            value={String(record.medal_bonus ?? record.pr50_items ?? "")}
            onChange={(event) => update(fieldId === "fitness_result" ? "medal_bonus" : "pr50_items", Number(event.target.value))}
          >
            <option value="">請選擇</option>
            {[0, 1, 2].map((count) => (
              <option key={count} value={count}>
                {count} 項
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-xs font-bold">
          <input type="checkbox" checked={record.completed_all === true} onChange={(event) => update("completed_all", event.target.checked)} />
          已完成四項檢測
        </label>
        <label className="flex items-center gap-2 text-xs font-bold">
          <input type="checkbox" checked={record.special === true} onChange={(event) => update("special", event.target.checked)} />
          特殊／不宜檢測資格
        </label>
      </div>
    </fieldset>
  );
}

function RewardSummaryField({
  fieldId,
  value,
  onChange,
  helper,
}: {
  fieldId: string;
  value: unknown;
  onChange: (key: string, value: unknown) => void;
  helper: string;
}) {
  const record = value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  const update = (key: string, next: number) => onChange(fieldId, { ...record, [key]: next });
  return (
    <fieldset className="rounded-2xl border border-[var(--jshs-border)] p-4">
      <legend className="px-1 text-sm font-black text-[var(--jshs-primary)]">功過相抵後獎勵紀錄</legend>
      <p className="mb-4 text-xs leading-5 jshs-muted-copy">{helper}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["major", "大功"],
          ["minor", "小功"],
          ["commendation", "嘉獎"],
        ].map(([key, label]) => (
          <label key={key} className="grid gap-1 text-xs font-bold">
            {label}
            <input type="text" inputMode="numeric" value={String(record[key] ?? "")} onChange={(event) => update(key, Number(event.target.value) || 0)} />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function renderDistrictFields(
  district: AdmissionDistrict,
  criteria: CriteriaState,
  updateCriteria: CriteriaStepProps["updateCriteria"],
  setBalanced: (key: string, value: boolean) => void
) {
  if (district === "tp")
    return (
      <>
        <h3>均衡學習與服務學習</h3>
        <BalancedFields balanced={criteria.balanced} setBalanced={setBalanced} helper="四領域每項 6 分，最多 24 分；每學期服務滿 6 小時得 4 分，最多 12 分。" />
        <NumberField label="每學期服務時數" value={criteria.serviceHoursBySemester} onChange={(value) => updateCriteria("serviceHoursBySemester", value)} helper="請依七上到九上輸入，例如 6, 6, 6。" />
      </>
    );
  if (district === "ct")
    return (
      <>
        <h3>就近、弱勢與多元學習</h3>
        <CheckboxField label="符合就近入學" checked={criteria.nearbyEligible} onChange={(value) => updateCriteria("nearbyEligible", value)} helper="符合免試就學區或共同就學區，得 10 分。" />
        <CheckboxField label="偏遠地區國中三年就讀" checked={criteria.remoteAreaEligible} onChange={(value) => updateCriteria("remoteAreaEligible", value)} helper="扶助弱勢項目計 1 分；與收入身分合計最多 3 分。" />
        <SelectField
          label="經濟身分"
          value={criteria.economicStatus}
          onChange={(value) => updateCriteria("economicStatus", value)}
          options={[
            ["NONE", "無"],
            ["LOWER_MIDDLE_INCOME", "中低收入戶（1 分）"],
            ["LOW_INCOME", "低收入戶（2 分）"],
          ]}
          helper="請依可提出的證明文件選擇。"
        />
        <BalancedFields balanced={criteria.balanced} setBalanced={setBalanced} helper="四領域每項 3 分，最多 12 分。" />
        <NumberField label="社團符合學期數" value={criteria.clubSemesters} onChange={(value) => updateCriteria("clubSemesters", value)} helper="每學期 1 分，最多 2 分。" />
        <NumberField label="服務學習時數（各學期）" value={criteria.serviceHoursBySemester} onChange={(value) => updateCriteria("serviceHoursBySemester", value)} helper="每學期滿 6 小時得 1 分，最多 3 學期。" />
        <DisciplineFields criteria={criteria} updateCriteria={updateCriteria} helper="無處分 6 分；警告未滿 3 支 3 分；有小過以上 0 分。" />
        <RewardFields criteria={criteria} updateCriteria={updateCriteria} helper="大功 3、小功 1、嘉獎 0.5 分，最多 4 分。" />
      </>
    );
  if (district === "tainan")
    return (
      <>
        <h3>就近與多元學習</h3>
        <CheckboxField label="符合就近入學／核准變更就學區" checked={criteria.nearbyEligible} onChange={(value) => updateCriteria("nearbyEligible", value)} helper="就近入學最多 10 分。" />
        <NumberField label="競賽成績分數" value={criteria.contestScore} onChange={(value) => updateCriteria("contestScore", value)} helper="請依競賽層級換算後輸入，最多 10 分。" />
        <RewardFields criteria={criteria} updateCriteria={updateCriteria} helper="無懲處基本 3 分，加獎勵最高 15 分；有懲處則此項為 0。" />
        <NumberField label="服務學習總時數" value={criteria.serviceHours} onChange={(value) => updateCriteria("serviceHours", value)} helper="每 1 小時 0.3 分，最多 15 分。" />
        <NumberField label="社團參與符合學期數" value={criteria.clubSemesters} onChange={(value) => updateCriteria("clubSemesters", value)} helper="每學期 3 分，前五學期最多 15 分。" />
        <SelectField
          label="體適能採計級距"
          value={criteria.fitnessTier}
          onChange={(value) => updateCriteria("fitnessTier", value)}
          options={[
            ["", "未填寫"],
            ["PR85_TWO_OR_MORE", "同次任兩項 PR85 以上（10 分）"],
            ["PR75_TWO_OR_MORE", "同次任兩項 PR75 以上（9 分）"],
            ["PR50_TWO_OR_MORE", "同次任兩項 PR50 以上（8 分）"],
            ["PR25", "達基本門檻 PR25（6 分）"],
            ["BELOW", "未達標／僅一項達標（4 分）"],
          ]}
          helper="身心障礙、重大傷病或體弱且有證明者，可勾選替代方案。"
        />
        <CheckboxField label="體適能特殊替代方案" checked={criteria.fitnessExempt} onChange={(value) => updateCriteria("fitnessExempt", value)} helper="符合文件條件時，比照基本門檻 6 分。" />
        <CheckboxField label="語言認證" checked={criteria.languageCertified} onChange={(value) => updateCriteria("languageCertified", value)} helper="閩南語、客家語、原住民族語基礎級以上或英語 CEFR A2 以上，5 分。" />
      </>
    );
  if (district === "kaohsiung")
    return (
      <>
        <h3>多元發展項目</h3>
        <BalancedFields balanced={criteria.balanced} setBalanced={setBalanced} helper="四領域任三領域 10 分、任兩領域 6 分、任一領域 3 分。" />
        <NumberField label="每學年服務時數" value={criteria.serviceHoursByYear} onChange={(value) => updateCriteria("serviceHoursByYear", value)} helper="每 3 小時 1 分，每學年最多 4 分；例如 12, 12, 12。" />
        <NumberField label="體適能達 PR25 以上的單項數" value={criteria.fitnessQualifiedItems} onChange={(value) => updateCriteria("fitnessQualifiedItems", value)} helper="每單項 3 分，體適能最多 20 分。" />
        <NumberField label="檢定證照分數" value={criteria.certificationScore} onChange={(value) => updateCriteria("certificationScore", value)} helper="依政府機關主辦的合格檢定換算，最多 20 分。" />
        <NumberField label="競賽表現分數" value={criteria.contestScore} onChange={(value) => updateCriteria("contestScore", value)} helper="請依競賽層級換算後輸入，最多 20 分。" />
        <RewardFields criteria={criteria} updateCriteria={updateCriteria} helper="大功 4.5、小功 1.5、嘉獎 0.5 分，最多 10 分。" />
        <NumberField label="幹部任滿學期數" value={criteria.leadershipSemesters} onChange={(value) => updateCriteria("leadershipSemesters", value)} helper="每學期 2 分，最多 10 分。" />
      </>
    );
  if (!["taoyuan-lienchiang", "tp", "ct", "tainan", "kaohsiung"].includes(district))
    return (
      <>
        <h3>依 Notebook 報告輸入本區小計</h3>
        <p className="mt-2 rounded-2xl bg-[var(--jshs-muted-surface)] p-4 text-sm leading-6 jshs-muted-copy">
          本區已開放完整試算流程。請依右側 Notebook 的本區規則表，將各章節核對後的小計填入；系統會保存結果、顯示總分，並把五科標示留作同分比序參考。正式資格與分數仍以當年度官方簡章為準。
        </p>
        <NumberField label="志願序小計" value={criteria.manualPreferenceScore} onChange={(value) => updateCriteria("manualPreferenceScore", value)} helper="上限依本區規則報告的志願序項目；請輸入核對後小計。" />
        <NumberField label="多元學習表現小計" value={criteria.manualMultipleLearningScore} onChange={(value) => updateCriteria("manualMultipleLearningScore", value)} helper="上限依本區規則報告的多元學習項目；請輸入核對後小計。" />
        <NumberField label="會考小計" value={criteria.manualExamScore} onChange={(value) => updateCriteria("manualExamScore", value)} helper="上限依本區規則報告的會考項目；請輸入核對後小計。" />
      </>
    );
  return (
    <>
      <h3>適性輔導與多元學習</h3>
      <CheckboxField label="符合畢業資格" checked={criteria.graduationEligible} onChange={(value) => updateCriteria("graduationEligible", value)} helper="符合畢業資格得 6 分。" />
      <CheckboxField label="生涯目標與志願科群相符" checked={criteria.careerGoalMatches} onChange={(value) => updateCriteria("careerGoalMatches", value)} helper="生涯規劃導航得 6 分。" />
      <CheckboxField label="符合桃連區就近入學資格" checked={criteria.nearbyEligible} onChange={(value) => updateCriteria("nearbyEligible", value)} helper="就近入學得 5 分。" />
      <RewardFields criteria={criteria} updateCriteria={updateCriteria} helper="品德表現：無記過 6 分，加獎勵後最多 10 分。" />
      <NumberField label="幹部任滿學期數" value={criteria.leadershipSemesters} onChange={(value) => updateCriteria("leadershipSemesters", value)} helper="服務表現中的幹部最多 4 分。" />
      <NumberField label="志願服務總時數" value={criteria.serviceHours} onChange={(value) => updateCriteria("serviceHours", value)} helper="每 1 小時 0.3 分，與幹部合計最多 10 分。" />
      <NumberField label="才藝競賽分數" value={criteria.contestScore} onChange={(value) => updateCriteria("contestScore", value)} helper="依國際、全國、區域或縣市層級換算，最多 10 分。" />
      <NumberField label="體適能分數" value={criteria.fitnessScore} onChange={(value) => updateCriteria("fitnessScore", value)} helper="單項達標即核給，最多 6 分。" />
      <DisciplineFields criteria={criteria} updateCriteria={updateCriteria} helper="銷過後無記過處分得 6 分；有紀錄則依正式規則核對。" />
    </>
  );
}

type CriteriaStepProps = {
  updateCriteria: <Key extends keyof CriteriaState>(key: Key, value: CriteriaState[Key]) => void;
};

function BalancedFields({
  balanced,
  setBalanced,
  helper,
}: {
  balanced: Record<string, boolean>;
  setBalanced: (key: string, value: boolean) => void;
  helper: string;
}) {
  return (
    <div className="mt-4 rounded-2xl bg-[var(--jshs-muted-surface)] p-4">
      <p className="text-sm font-black">均衡學習</p>
      <p className="mt-1 text-xs leading-5 jshs-muted-copy">{helper}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {Object.entries({
          healthAndPE: "健康與體育",
          arts: "藝術",
          integrativeActivities: "綜合活動",
          technology: "科技",
        }).map(([key, label]) => (
          <label key={key} className="flex items-center gap-3 text-sm">
            <input type="checkbox" checked={balanced[key]} onChange={(event) => setBalanced(key, event.target.checked)} />
            {label}
          </label>
        ))}
      </div>
    </div>
  );
}

function CheckboxField({
  label,
  checked,
  onChange,
  helper,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  helper: string;
}) {
  return (
    <label className="mt-3 flex items-start gap-3 rounded-2xl bg-[var(--jshs-muted-surface)] p-4 text-sm">
      <input className="mt-1" type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>
        <strong>{label}</strong>
        <small className="mt-1 block font-normal leading-5 jshs-muted-copy">{helper}</small>
      </span>
    </label>
  );
}

function NumberField({
  label,
  value,
  onChange,
  helper,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  helper: string;
}) {
  return (
    <label className="mt-4 grid gap-2 text-sm font-black text-[var(--jshs-primary)]">
      {label}
      <input type="text" inputMode="decimal" value={value} onChange={(event) => onChange(event.target.value)} placeholder="0" />
      <small className="font-normal leading-5 jshs-muted-copy">{helper}</small>
    </label>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
  helper,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly (readonly [string, string])[];
  helper: string;
}) {
  return (
    <label className="mt-4 grid gap-2 text-sm font-black text-[var(--jshs-primary)]">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
      <small className="font-normal leading-5 jshs-muted-copy">{helper}</small>
    </label>
  );
}

function DisciplineFields({
  criteria,
  updateCriteria,
  helper,
}: {
  criteria: CriteriaState;
  updateCriteria: CriteriaStepProps["updateCriteria"];
  helper: string;
}) {
  return (
    <div className="mt-5 rounded-2xl border border-[var(--jshs-border)] p-4">
      <p className="text-sm font-black">處分／記過紀錄</p>
      <p className="mt-1 text-xs leading-5 jshs-muted-copy">{helper}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <NumberField label="警告" value={criteria.warnings} onChange={(value) => updateCriteria("warnings", value)} helper="次數" />
        <NumberField label="小過" value={criteria.minorDemerits} onChange={(value) => updateCriteria("minorDemerits", value)} helper="次數" />
        <NumberField label="大過" value={criteria.majorDemerits} onChange={(value) => updateCriteria("majorDemerits", value)} helper="次數" />
      </div>
    </div>
  );
}

function RewardFields({
  criteria,
  updateCriteria,
  helper,
}: {
  criteria: CriteriaState;
  updateCriteria: CriteriaStepProps["updateCriteria"];
  helper: string;
}) {
  return (
    <div className="mt-5 rounded-2xl border border-[var(--jshs-border)] p-4">
      <p className="text-sm font-black">獎勵紀錄</p>
      <p className="mt-1 text-xs leading-5 jshs-muted-copy">{helper}</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <NumberField label="大功" value={criteria.majorMerits} onChange={(value) => updateCriteria("majorMerits", value)} helper="次數" />
        <NumberField label="小功" value={criteria.minorMerits} onChange={(value) => updateCriteria("minorMerits", value)} helper="次數" />
        <NumberField label="嘉獎" value={criteria.commendations} onChange={(value) => updateCriteria("commendations", value)} helper="次數" />
      </div>
    </div>
  );
}

function RuleGuide({ rule }: { rule: AdmissionRule }) {
  return (
    <div className="mt-8">
      <h3 className="text-base font-bold text-slate-900">本區規則骨架</h3>
      <div className="mt-3 grid gap-3">
        {rule.categories.map((item) => (
          <article key={item.key} className="rounded-2xl bg-slate-50/80 border border-slate-200/60 p-4">
            <div className="flex items-center justify-between gap-3">
              <strong className="text-sm font-bold text-slate-800">{item.label}</strong>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-600 border border-slate-200 jshs-chip">
                上限 {item.max} 分
              </span>
            </div>
            <p className="mt-2 text-sm leading-6 jshs-muted-copy">{item.description}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

function RuleAside({
  rule: inputRule,
  result,
  liveResult,
  missing,
  onJumpToStep,
}: {
  rule: AdmissionRule;
  result: ScoreResult | null;
  liveResult: ScoreResult | null;
  missing: readonly string[];
  onJumpToStep?: (step: StepId) => void;
}) {
  const rule = { ...inputRule, academicYear: SERVICE_YEAR };
  const activeResult = result || liveResult;
  const hasCompleteResult = activeResult?.status === "complete" && activeResult.totalScore !== null;
  const currentTotal = activeResult?.totalScore ?? (activeResult?.exam?.examPerformanceScore ? activeResult.exam.examPerformanceScore : null);
  const tieBreakers = rule.tieBreakers.slice(0, 6).map((item) => resolveAdmissionMissingFieldLabels([item], rule)[0]);

  return (
    <aside className="admission-summary p-5 md:p-6 rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:sticky lg:top-20 self-start jshs-surface-card">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="jshs-eyebrow">目前進度</p>
        <SourceBadge sourceType="official_based_calculation" />
      </div>
      <h2 className="mt-2 text-xl font-bold text-slate-900">{SERVICE_YEAR} 學年度・{rule.label}</h2>
      <p className="mt-1 text-xs leading-5 jshs-muted-copy">規則來源 {SOURCE_ACADEMIC_YEAR} 學年度；116 正式規則待公告。</p>

      {/* Main Score Hero */}
      <div className="mt-4 rounded-2xl bg-gradient-to-br from-[#0071e3] to-[#005bb5] p-5 text-white shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-white/80">目前總分</span>
          {activeResult && !hasCompleteResult ? (
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-medium text-white">即時試算中</span>
          ) : null}
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <strong className="text-4xl md:text-5xl font-black tracking-tight text-white">
            {currentTotal !== null ? currentTotal : "尚未計算"}
          </strong>
          {currentTotal !== null ? <span className="text-sm font-semibold text-white/80">分</span> : null}
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-white/20 pt-2 text-xs text-white/85">
          <span>滿分 {rule.totalScore} 分（本區上限）</span>
          {activeResult?.exam?.examTotalPoints ? (
            <span>積點：{activeResult.exam.examTotalPoints} 點</span>
          ) : null}
        </div>
      </div>

      {/* Category Progress Bars */}
      <div className="mt-5 space-y-3">
        <div className="flex items-center justify-between">
          <p className="jshs-info-group-title text-xs font-bold uppercase tracking-wider text-slate-500">分項進度與上限</p>
          <span className="text-[11px] text-slate-400">計算版本：{SERVICE_YEAR} 學年度官方規則</span>
        </div>
        <div className="space-y-2.5">
          {rule.categories.map((category) => {
            const breakdown = activeResult?.scoreBreakdown?.find(
              (item) => item.key === category.key || item.label.includes(category.label)
            );
            const score = breakdown?.score ?? 0;
            const max = category.max;
            const pct = max > 0 ? Math.min(100, Math.round((score / max) * 100)) : 0;
            const isFilled = breakdown !== undefined && breakdown.score > 0;
            return (
              <div key={category.key} className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>{category.label}</span>
                  <span>
                    {isFilled ? `${score} / ` : ""}上限 {max} 分
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className="h-full rounded-full bg-[#0071e3] transition-all duration-300"
                    style={{ width: `${isFilled ? pct : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Missing Fields / Data Gaps */}
      <div className="mt-5 border-t border-slate-100 pt-4">
        <p className="jshs-info-group-title text-xs font-bold uppercase tracking-wider text-slate-500">目前資料缺口</p>
        {missing.length > 0 ? (
          <div className="mt-2.5">
            <p className="text-xs text-slate-500 mb-2">還有 {missing.length} 項資料尚未填寫（點擊可直接跳轉）：</p>
            <div className="flex flex-wrap gap-1.5">
              {missing.map((item, index) => {
                const targetStep: StepId =
                  item.includes("就學區") || item.includes("服務年度")
                    ? "context"
                    : item.includes("會考") || item.includes("作文")
                    ? "exam"
                    : "criteria";
                return (
                  <button
                    key={`${item}-${index}`}
                    type="button"
                    onClick={() => onJumpToStep?.(targetStep)}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50/80 px-2 py-1 text-xs font-medium text-amber-900 transition hover:bg-amber-100 active:scale-95"
                    title={`點擊跳轉至「${steps.find(([id]) => id === targetStep)?.[2]}」`}
                  >
                    <span>{item}</span>
                    <span className="text-amber-600">→</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="mt-2 rounded-xl bg-emerald-50 border border-emerald-200 p-2 text-xs font-medium text-emerald-800">
            ✓ 必要比序項目已備妥，可立即產生個人積分摘要！
          </p>
        )}
      </div>

      {/* Tie-breakers */}
      <div className="mt-5 border-t border-slate-100 pt-4">
        <p className="jshs-info-group-title text-xs font-bold uppercase tracking-wider text-slate-500">同分比序</p>
        <ol className="mt-2 space-y-1 text-xs leading-5 text-slate-600">
          {tieBreakers.map((item, index) => (
            <li key={`${item}-${index}`} className="flex items-start gap-1.5">
              <span className="font-semibold text-slate-400">{index + 1}.</span>
              <span>{item}</span>
            </li>
          ))}
        </ol>
        {rule.verificationStatus && /partial|unresolved|blocker/i.test(rule.verificationStatus) ? (
          <p className="mt-2 text-xs text-amber-800 bg-amber-50 rounded-lg p-2">
            同分比序資料仍有待確認項目，請以本區最新官方公告為準。
          </p>
        ) : null}
      </div>

      <details className="mt-5 border-t border-slate-100 pt-4 text-xs">
        <summary className="cursor-pointer font-bold text-slate-600 hover:text-slate-900">官方資料依據</summary>
        <p className="mt-2 leading-5 jshs-muted-copy">{rule.sourceNote}</p>
      </details>
    </aside>
  );
}

function ResultStep({
  result,
  status,
  missing,
  rule,
  onClear,
}: {
  result: ScoreResult | null;
  status: string;
  missing: readonly string[];
  rule: AdmissionRule;
  onClear: () => void;
}) {
  const displayedMissing = resolveAdmissionMissingFieldLabels(result?.missingFields ?? missing, rule);
  const rows =
    result?.scoreBreakdown?.map((item) => [item.label, item.score, item.max, item.calculation, item.includedInTotal] as const) ?? [];
  const district = districtCode(rule.code);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="jshs-eyebrow">結果摘要</p>
        <SourceBadge sourceType="official_based_calculation" />
      </div>
      <h2 className="mt-2 text-xl font-bold text-slate-900">這個結果可以怎麼用？</h2>
      <p className="mt-2 text-xs leading-5 jshs-muted-copy">
        服務年度 {SERVICE_YEAR}；規則來源 {SOURCE_ACADEMIC_YEAR}；116 正式規則待公告。這是依官方規則計算的 JSHS 結果，不是官方公布的試算結果。
      </p>
      {result?.status === "incomplete" ? (
        <p className="mt-5 rounded-2xl border border-dashed border-[var(--jshs-border)] p-5 text-sm leading-7 text-slate-600">
          部分官方規則尚待確認，因此目前無法產生完整試算結果。
        </p>
      ) : result ? (
        <>
          <div className="mt-6 flex flex-wrap items-end gap-4 rounded-2xl bg-gradient-to-br from-[#0071e3] to-[#005bb5] p-6 text-white shadow-xs">
            <div>
              <span className="block text-sm text-white/80">目前總分</span>
              <strong className="mt-1 block text-5xl font-black text-white">{result.totalScore}</strong>
            </div>
            <span className="pb-1 text-sm text-white/85">
              滿分 {rule.totalScore} · {rule.label}
            </span>
          </div>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="py-2.5 pr-4">項目</th>
                  <th className="py-2.5 px-4">目前分數</th>
                  <th className="py-2.5 px-4">上限</th>
                  <th className="py-2.5 px-4">怎麼來的</th>
                  <th className="py-2.5 pl-4">是否列入總分</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {rows.map(([label, score, cap, explanation, included]) => (
                  <tr key={String(label)}>
                    <th className="py-3 pr-4 font-semibold text-slate-900">{label}</th>
                    <td className="py-3 px-4 font-bold text-[#0071e3]">{score}</td>
                    <td className="py-3 px-4 text-slate-500">{cap}</td>
                    <td className="py-3 px-4 text-xs text-slate-500">{explanation}</td>
                    <td className="py-3 pl-4">
                      <span
                        className={`inline-block rounded px-2 py-0.5 text-xs font-semibold ${
                          included ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {included ? "是" : "僅同分比序"}
                      </span>
                    </td>
                  </tr>
                ))}
                <tr>
                  <th className="py-3 pr-4 font-semibold text-slate-900">會考同分比序點</th>
                  <td className="py-3 px-4 font-bold text-[#0071e3]">{result.exam.examTotalPoints || "—"}</td>
                  <td className="py-3 px-4 text-slate-500">依本區規則</td>
                  <td className="py-3 px-4 text-xs text-slate-500">五科標示與寫作依本區順序逐項比序。</td>
                  <td className="py-3 pl-4">
                    <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                      僅同分比序
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <p className="mt-5 rounded-2xl bg-[var(--jshs-muted-surface)] p-5 leading-7 jshs-muted-copy">
          尚未產生結果。請回到前面補齊會考與志願序資料。
        </p>
      )}
      <p className="mt-5 text-sm font-black text-[var(--jshs-primary)]" role="status">
        {status}
      </p>
      <p className="mt-4 text-sm leading-6 text-slate-600">
        規則來源：
        <a className="font-bold underline text-[#0071e3]" href={rule.officialSourceUrl} target="_blank" rel="noreferrer">
          {rule.officialSourceName}
        </a>
        （最後核對 {rule.verifiedAt}）。
      </p>
      <div className="mt-7 grid gap-4 md:grid-cols-2">
        <InfoCard title="可以用來做什麼" body="比較候選校科、看出哪一項仍可補強，並把結果帶到我的規劃。" />
        <InfoCard title="不能用來做什麼" body="不能當作正式錄取保證，也不能取代當年度簡章、名額、資格審查或招生委員會判定。" />
      </div>
      {displayedMissing.length ? (
        <div className="mt-6 rounded-2xl border border-dashed border-[var(--jshs-border)] p-4 text-sm leading-6 text-slate-600">
          <strong>尚未完成／還有以下資料需要填寫：</strong>
          {displayedMissing.join("、")}
        </div>
      ) : null}
      <div className="mt-7 flex flex-wrap gap-3">
        <Link
          className="px-5 py-3 text-sm font-semibold rounded-xl bg-[#0071e3] text-white hover:bg-[#0077ed] transition shadow-xs jshs-button-primary"
          href={`/planner/custom?district=${district}&score=${result?.totalScore ?? ""}`}
        >
          自己排
        </Link>
        <Link
          className="px-5 py-3 text-sm font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition shadow-xs jshs-button-secondary"
          href={`/planner/recommend?district=${district}&score=${result?.totalScore ?? ""}`}
        >
          系統推薦
        </Link>
        <button
          type="button"
          onClick={onClear}
          className="px-5 py-3 text-sm font-semibold rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-red-50 hover:border-red-200 hover:text-red-600 transition shadow-xs jshs-button-secondary"
        >
          清除試算資料
        </button>
      </div>
    </div>
  );
}

function districtCode(code: AdmissionDistrict) {
  return code;
}

function InfoCard({ title, body }: { title: string; body: string }) {
  return (
    <article className="rounded-2xl bg-[var(--jshs-muted-surface)] p-4">
      <h3 className="text-base font-bold text-slate-800">{title}</h3>
      <p className="mt-2 text-sm leading-6 jshs-muted-copy">{body}</p>
    </article>
  );
}
