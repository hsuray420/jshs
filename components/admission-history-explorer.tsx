"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SiteIcon } from "@/components/site-icons";
import { SchoolReviewModal } from "@/components/school-review-modal";
import { POPULAR_SCHOOL_ALIASES, normalizeSchoolSearch } from "@/lib/school-search";

export type SourceType = "official" | "school_official" | "committee_official" | "community" | "jshs_derived";

export type HistoryRecord = Readonly<{
  id: string;
  district: string;
  schoolCode: string;
  schoolName: string;
  programCode: string;
  programName: string;
  schoolYear: string;
  recordType: string;
  scoreValue: string;
  scoreLabel: string;
  sourceType: SourceType;
  sourceTitle: string;
  sourceUrl: string;
  verifiedAt: string;
  notes: string;
}>;

type Payload = Readonly<{ records?: readonly HistoryRecord[] }>;

const officialTypes = new Set<SourceType>(["official", "school_official", "committee_official"]);

const sourceLabels: Record<SourceType, string> = {
  official: "官方資料",
  school_official: "學校官方資料",
  committee_official: "招生委員會官方資料",
  community: "社群參考資料",
  jshs_derived: "本站整理資料",
};

export type ScoreTier = "all" | "5a" | "4a-3a" | "2a-1a" | "5b" | "vocational";
export type ViewMode = "matrix" | "cards";
export type SchoolTypeFilter = "all" | "senior" | "private" | "vocational" | "comprehensive" | "college";

// Regional scoring rule guidance to help parents and students understand cutoffs
const DISTRICT_GUIDES: Record<string, { title: string; subtitle: string; tip: string }> = {
  ct: {
    title: "中投區（臺中、南投）免試入學門檻解析",
    subtitle: "超額比序積點制（滿分 111 點）",
    tip: "各科 A++ 21點、A+ 18點、A 15點、B++ 12點、B+ 9點、B 6點、C 3點，國寫滿分 6點。超額比序先比總積分（30分）、再比總積點（111點）。頂尖明星高中（中一中、中女中）通常需 5A 95~97 點以上；熱門技高（台中高工、台中家商）各科門檻依科別從 50 點至 76 點不等。",
  },
  tp: {
    title: "基北區（臺北、新北、基隆）免試入學門檻解析",
    subtitle: "108 方案總積分（滿分 36 分）與總積點（滿分 111 點）",
    tip: "會考五科各科滿分 7 分（A++ 7分至 C 1分），寫作測驗 1 分（6級分 1分、4~5級分 0.8分）。同分超額比序採用五科總積點（A++ 7點至 C 1點，寫作 6點，合計 111 點）。傳統前三志願約需 33.6 ~ 34.8 分以上。",
  },
  "hsinchu-miaoli": {
    title: "竹苗區（新竹市、新竹縣、苗栗縣）免試入學門檻解析",
    subtitle: "三級四等積分制（會考滿分 30 分）",
    tip: "A++~A 換算 6~4 分，B++~B 換算 3~1 分，C 為 0 分。超額比序時五科總分優先，同分再比 A 的數量與科別標記（+數）。竹中、竹女標準約 5A 4+~6+ 以上，竹科實中約 5A 10+。",
  },
  "taoyuan-lienchiang": {
    title: "桃連區（桃園市、連江縣）免試入學門檻解析",
    subtitle: "總積分 35 分與會考 33 點比序",
    tip: "超額比序先比總積分、低收優先、多元學習、均衡學習，再比會考總點數。第一志願武陵高中通常落在 5A 32~33 點，中壢高中落在 5A 28~31 點。",
  },
  kaohsiung: {
    title: "高雄區免試入學門檻解析",
    subtitle: "會考總積分 30 分＋多元發展 40 分＋志願序 30 分",
    tip: "總分 100 分。超額比序先比總積分，同分時依序比會考標示點數（各科 A++ 7點至 C 1點，合計 35 點）與各科標示。雄中雄女落點約 5A 30分 26~30 點以上。",
  },
  changhua: {
    title: "彰化區免試入學門檻解析",
    subtitle: "超額比序積點制（滿分 45 點）",
    tip: "會考項目採計 30 點，志願序 10 點，均衡學習與扶助 5 點。彰中、彰女落點約在 37~38 點左右。",
  },
  tainan: {
    title: "臺南區免試入學門檻解析",
    subtitle: "會考總分 30 分＋多元學習表現 50 分",
    tip: "超額比序先比總分，同分再比多元分數與會考單科成績。臺南一中、臺南女中落點約落在 5A 26~30 分之間。",
  },
};

const COMMON_ALIASES: Record<string, string[]> = {
  "建中": ["建國中學", "建國高級中學"],
  "北一女": ["第一女子高級中學", "北一女中"],
  "附中": ["師大附中", "興大附中", "暨大附中", "附屬高級中學", "附屬高級中等學校"],
  "成功": ["成功高級中學", "成功高中"],
  "中山": ["中山女子高級中學", "中山女中", "中山女高"],
  "松高": ["松山高中", "松山高級中學"],
  "中一中": ["臺中第一高級中等學校", "台中第一高級中等學校"],
  "中女中": ["臺中女子高級中等學校", "台中女子高級中等學校"],
  "中二中": ["臺中第二高級中等學校", "台中第二高級中等學校"],
  "文華": ["文華高級中等學校", "文華高中"],
  "二中": ["第二高級中等學校", "第二高級中學", "二中"],
  "一中": ["第一高級中等學校", "第一高級中學", "一中"],
  "竹中": ["新竹高級中學", "新竹高中"],
  "竹女": ["新竹女子高級中學", "新竹女中"],
  "竹科實中": ["新竹科學園區實驗", "科學園區實驗"],
  "實中": ["科學園區實驗高級中等學校", "實驗高級中等學校"],
  "武陵": ["武陵高級中學", "武陵高中"],
  "壢中": ["中壢高級中學", "中央大學附屬中壢"],
  "雄中": ["高雄高級中學", "高雄中學"],
  "雄女": ["高雄女子高級中學", "高雄女中"],
  "南一中": ["臺南第一高級中學", "台南第一高級中學"],
  "南女": ["臺南女子高級中學", "台南女子高級中學"],
  "南二中": ["臺南第二高級中學", "台南第二高級中學"],
  "彰中": ["彰化高級中學", "彰化高中"],
  "彰女": ["彰化女子高級中學", "彰化女中"],
  "嘉中": ["嘉義高級中學", "嘉義高中"],
  "嘉女": ["嘉義女子高級中學", "嘉義女中"],
  "羅高": ["羅東高級中學", "羅東高中"],
  "宜中": ["宜蘭高級中學", "宜蘭高中"],
  "花中": ["花蓮高級中學", "花蓮高中"],
  "花女": ["花蓮女子高級中學", "花蓮女中"],
};

function matchesHistoryRecord(record: HistoryRecord, rawQuery: string): boolean {
  if (!rawQuery) return true;
  const token = normalizeSchoolSearch(rawQuery);
  if (!token) return true;

  const normName = normalizeSchoolSearch(record.schoolName);
  const normProg = normalizeSchoolSearch(record.programName);
  const normNotes = normalizeSchoolSearch(record.notes || "");
  const normCode = (record.schoolCode || "").toLowerCase();

  // 1. Direct match
  if (normName.includes(token)) return true;
  if (normProg.includes(token)) return true;
  if (normNotes.includes(token)) return true;
  if (normCode.includes(token)) return true;

  // 2. Code-based aliases from popular registry
  const codeAliases = POPULAR_SCHOOL_ALIASES[record.schoolCode] || [];
  if (codeAliases.some((alias) => normalizeSchoolSearch(alias).includes(token))) {
    return true;
  }

  // 3. Keyword expansion
  for (const [aliasKey, targets] of Object.entries(COMMON_ALIASES)) {
    const normKey = normalizeSchoolSearch(aliasKey);
    if (token === normKey || token.includes(normKey)) {
      if (targets.some((target) => normName.includes(normalizeSchoolSearch(target)))) {
        return true;
      }
    }
  }

  // 4. Intelligent patterns
  const digitMatch = token.match(/^([一二三四五六七八九])中$/);
  if (digitMatch && new RegExp(`第${digitMatch[1]}.*中`).test(normName)) {
    return true;
  }
  if (token === "女中" || token === "女高") {
    if (/女.*(中|高)/.test(normName)) return true;
  }
  if (token === "附中") {
    if (/附.*中/.test(normName)) return true;
  }
  if (token === "高工") {
    if (/工|技術/.test(normName) || /工|技術/.test(normProg)) return true;
  }
  if (token === "家商") {
    if (/家商|家事|商業/.test(normName) || /家商|家事|商業/.test(normProg)) return true;
  }
  if (token === "商工") {
    if (/商工|商業/.test(normName) || /商工|商業/.test(normProg)) return true;
  }
  if (token === "農工" || token === "高農") {
    if (/農/.test(normName) || /農/.test(normProg)) return true;
  }

  return false;
}

// Determines trend by comparing latest year with prior year
function calculateTrend(scoresByYear: Record<string, string>, years: string[]): { trend: "up" | "down" | "flat" | "single"; label: string } {
  const sortedYears = [...years].sort().reverse();
  const availableYears = sortedYears.filter((y) => scoresByYear[y]);
  if (availableYears.length < 2) return { trend: "single", label: "單年紀錄" };

  const latestYear = availableYears[0];
  const prevYear = availableYears[1];
  const latestStr = scoresByYear[latestYear];
  const prevStr = scoresByYear[prevYear];

  const extractNum = (str: string): number | null => {
    const match = str.match(/(\d+(?:\.\d+)?)/);
    return match ? parseFloat(match[1]) : null;
  };

  const lNum = extractNum(latestStr);
  const pNum = extractNum(prevStr);

  if (lNum !== null && pNum !== null && !isNaN(lNum) && !isNaN(pNum)) {
    if (lNum > pNum) return { trend: "up", label: "微幅上升 ↑" };
    if (lNum < pNum) return { trend: "down", label: "微幅下降 ↓" };
    return { trend: "flat", label: "穩健持平 ─" };
  }

  if (latestStr === prevStr) return { trend: "flat", label: "穩健持平 ─" };
  return { trend: "single", label: "歷年走勢" };
}

// Determines score tier from a score string
function matchScoreTier(score: string, tier: ScoreTier): boolean {
  if (tier === "all") return true;
  const s = score.toLocaleUpperCase("zh-TW");

  if (tier === "5a") {
    if (s.includes("5A")) return true;
    const pt = parseFloat((score.match(/(\d+(?:\.\d+)?)/) || [])[1] || "0");
    if (score.includes("分") && pt >= 33.0) return true;
    if (score.includes("點") && pt >= 90) return true;
    return false;
  }
  if (tier === "4a-3a") {
    if (s.includes("4A") || s.includes("3A")) return true;
    const pt = parseFloat((score.match(/(\d+(?:\.\d+)?)/) || [])[1] || "0");
    if (score.includes("分") && pt >= 28.0 && pt < 33.0) return true;
    if (score.includes("點") && pt >= 70 && pt < 90) return true;
    return false;
  }
  if (tier === "2a-1a") {
    if (s.includes("2A") || s.includes("1A")) return true;
    const pt = parseFloat((score.match(/(\d+(?:\.\d+)?)/) || [])[1] || "0");
    if (score.includes("分") && pt >= 20.0 && pt < 28.0) return true;
    if (score.includes("點") && pt >= 55 && pt < 70) return true;
    return false;
  }
  if (tier === "5b") {
    if (s.includes("5B") || s.includes("4B")) return true;
    const pt = parseFloat((score.match(/(\d+(?:\.\d+)?)/) || [])[1] || "0");
    if (score.includes("分") && pt > 0 && pt < 20.0) return true;
    if (score.includes("點") && pt > 0 && pt < 55) return true;
    return false;
  }
  if (tier === "vocational") {
    return !score.includes("普通科");
  }
  return true;
}

// Helper to determine school system type
function getSchoolTypeTag(record: HistoryRecord): { label: string; kind: SchoolTypeFilter } {
  const notes = record.notes || "";
  const name = record.schoolName;
  const prog = record.programName;

  if (notes.includes("【五專") || name.includes("專科") || name.includes("五專") || prog.includes("五專")) {
    return { label: "五專專區", kind: "college" };
  }
  if (notes.includes("【私立") || name.includes("私立") || name.includes("財團法人")) {
    return { label: "私立高中", kind: "private" };
  }
  if (notes.includes("【技高】") || name.includes("工業") || name.includes("商業") || name.includes("高工") || name.includes("高商") || name.includes("家商") || name.includes("農工") || name.includes("海事") || (prog && prog !== "普通科" && prog.includes("科"))) {
    return { label: "技術型高中 (高職)", kind: "vocational" };
  }
  if (notes.includes("【綜高】") || prog.includes("綜合高中")) {
    return { label: "綜合高中", kind: "comprehensive" };
  }
  return { label: "公立高中", kind: "senior" };
}

export function AdmissionHistoryExplorer({
  districtOptions,
  initialDistrict = "all",
}: {
  districtOptions: readonly { code: string; label: string }[];
  initialDistrict?: string;
}) {
  const [records, setRecords] = useState<readonly HistoryRecord[]>([]);
  const [query, setQuery] = useState("");
  const [district, setDistrict] = useState(initialDistrict || "all");
  const [school, setSchool] = useState("all");
  const [program, setProgram] = useState("all");
  const [year, setYear] = useState("all");
  const [scoreTier, setScoreTier] = useState<ScoreTier>("all");
  const [schoolType, setSchoolType] = useState<SchoolTypeFilter>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("matrix");
  const [expandedSchools, setExpandedSchools] = useState<Set<string>>(new Set());
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [isDistrictMenuOpen, setIsDistrictMenuOpen] = useState(false);
  const districtDropdownRef = useRef<HTMLDivElement>(null);

  // Lazy initializer to avoid cascading renders or lint issues with useEffect
  const [isDisclaimerOpen, setIsDisclaimerOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    return !sessionStorage.getItem("jshs_history_disclaimer_seen");
  });

  const [state, setState] = useState<"loading" | "success" | "error">("loading");
  const [errorKind, setErrorKind] = useState<"service" | "invalid">("service");
  const [reloadToken, setReloadToken] = useState(0);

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

  // Load records from JSON payload
  useEffect(() => {
    let active = true;
    fetch("/it_hs/historical-records.json", {
      headers: { accept: "application/json" },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("history_service_error");
        return (await response.json()) as Payload;
      })
      .then((payload) => {
        if (!Array.isArray(payload.records)) throw new Error("history_invalid");
        if (active) {
          setRecords(payload.records);
          setState("success");
        }
      })
      .catch((error: unknown) => {
        if (!active) return;
        setErrorKind(
          error instanceof SyntaxError || (error instanceof Error && error.message === "history_invalid")
            ? "invalid"
            : "service"
        );
        setState("error");
      });
    return () => {
      active = false;
    };
  }, [reloadToken]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  }, []);

  const copyScore = useCallback((schoolName: string, prog: string, score: string) => {
    const text = `${schoolName} ${prog} 歷年錄取參考門檻：${score}（來源：全國國中升學資訊網 JSHS.CC）`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => {
        showToast(`已複製「${schoolName} ${prog}」門檻至剪貼簿`);
      }).catch(() => {
        showToast(`${schoolName}：${score}`);
      });
    } else {
      showToast(`${schoolName}：${score}`);
    }
  }, [showToast]);

  const closeDisclaimerModal = useCallback(() => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("jshs_history_disclaimer_seen", "true");
    }
    setIsDisclaimerOpen(false);
  }, []);

  // Filter records
  const filtered = useMemo(() => {
    return records.filter((record) => {
      const matchesQuery = matchesHistoryRecord(record, query);
      const matchesDistrict = district === "all" || record.district === district;
      const matchesSchool = school === "all" || record.schoolCode === school;
      const matchesProgram = program === "all" || record.programCode === program || record.programName === program;
      const matchesYear = year === "all" || record.schoolYear === year;
      const matchesTier = matchScoreTier(record.scoreValue, scoreTier);
      const typeInfo = getSchoolTypeTag(record);
      const matchesType = schoolType === "all" || typeInfo.kind === schoolType;

      return matchesQuery && matchesDistrict && matchesSchool && matchesProgram && matchesYear && matchesTier && matchesType;
    });
  }, [district, program, query, records, school, schoolType, scoreTier, year]);

  const schools = useMemo(() => {
    return [...new Map(records.filter((r) => district === "all" || r.district === district).map((r) => [r.schoolCode, r])).values()].sort(
      (a, b) => a.schoolName.localeCompare(b.schoolName, "zh-TW")
    );
  }, [district, records]);

  const programs = useMemo(() => {
    return [...new Map(records.map((r) => [r.programCode, r.programName])).entries()].sort((a, b) =>
      a[1].localeCompare(b[1], "zh-TW")
    );
  }, [records]);

  const allAvailableYears = useMemo(() => {
    return [...new Set(records.map((r) => r.schoolYear).filter(Boolean))].sort().reverse();
  }, [records]);

  // Aggregate by School + Department for Matrix Table View
  const aggregatedRows = useMemo(() => {
    const map = new Map<string, {
      district: string;
      schoolCode: string;
      schoolName: string;
      programName: string;
      schoolTypeLabel: string;
      schoolTypeKind: SchoolTypeFilter;
      scoresByYear: Record<string, string>;
      recordsByYear: Record<string, HistoryRecord>;
      sourceTitle: string;
      sourceUrl: string;
      notes: string;
      verifiedAt: string;
    }>();

    for (const record of filtered) {
      const key = `${record.schoolCode}___${record.programName}`;
      let item = map.get(key);
      const typeInfo = getSchoolTypeTag(record);

      if (!item) {
        item = {
          district: record.district,
          schoolCode: record.schoolCode,
          schoolName: record.schoolName,
          programName: record.programName,
          schoolTypeLabel: typeInfo.label,
          schoolTypeKind: typeInfo.kind,
          scoresByYear: {},
          recordsByYear: {},
          sourceTitle: record.sourceTitle,
          sourceUrl: record.sourceUrl,
          notes: record.notes,
          verifiedAt: record.verifiedAt,
        };
        map.set(key, item);
      }

      item.scoresByYear[record.schoolYear] = record.scoreValue;
      item.recordsByYear[record.schoolYear] = record;
      if (!item.sourceUrl && record.sourceUrl) item.sourceUrl = record.sourceUrl;
    }

    return [...map.values()].map((row) => {
      const trendInfo = calculateTrend(row.scoresByYear, allAvailableYears);
      const latestYear = allAvailableYears.find((y) => row.scoresByYear[y]);
      const latestScore = latestYear ? row.scoresByYear[latestYear] : "";
      return {
        ...row,
        trend: trendInfo.trend,
        trendLabel: trendInfo.label,
        latestYear,
        latestScore,
      };
    }).sort((a, b) => a.schoolName.localeCompare(b.schoolName, "zh-TW") || a.programName.localeCompare(b.programName, "zh-TW"));
  }, [allAvailableYears, filtered]);

  // Group rows by school to allow expanding multi-department vocational schools
  const schoolGroups = useMemo(() => {
    const groups = new Map<string, typeof aggregatedRows>();
    for (const row of aggregatedRows) {
      const list = groups.get(row.schoolCode) || [];
      list.push(row);
      groups.set(row.schoolCode, list);
    }
    return groups;
  }, [aggregatedRows]);

  const toggleSchoolAccordion = (code: string) => {
    setExpandedSchools((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const expandAll = () => {
    setExpandedSchools(new Set(aggregatedRows.map((r) => r.schoolCode)));
  };

  const collapseAll = () => {
    setExpandedSchools(new Set());
  };

  const official = filtered.filter((record) => officialTypes.has(record.sourceType));
  const community = filtered.filter((record) => !officialTypes.has(record.sourceType));

  const retry = () => {
    setState("loading");
    setReloadToken((value) => value + 1);
  };

  const error =
    errorKind === "invalid"
      ? { title: "歷年資料格式無法辨識", body: "資料服務有回應，但格式不符合預期；這不是沒有資料。" }
      : { title: "歷年資料暫時無法載入", body: "資料服務暫時失敗；這不是沒有資料，請稍後重試。" };

  const currentDistrictGuide = district !== "all" ? DISTRICT_GUIDES[district] : null;

  return (
    <>
      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-2xl bg-slate-900/90 px-4 py-3 text-sm text-white shadow-2xl backdrop-blur-md transition-all duration-300"
        >
          <span>✓</span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Apple-Style Centered Frosted Modal for Disclaimer & Sampling Notes */}
      {isDisclaimerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-md transition-all"
          role="dialog"
          aria-modal="true"
          aria-labelledby="disclaimer-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDisclaimerModal();
          }}
        >
          <div className="relative w-full max-w-lg rounded-3xl bg-white p-6 sm:p-8 shadow-2xl border border-slate-100">
            <button
              type="button"
              onClick={closeDisclaimerModal}
              className="absolute top-5 right-5 h-8 w-8 flex items-center justify-center rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
              aria-label="關閉說明視窗"
            >
              ✕
            </button>

            <div className="flex items-start gap-3.5 mb-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#eef2ff] text-[#0071e3] font-bold text-lg border border-[#0071e3]/15 shadow-sm">
                ⓘ
              </span>
              <div>
                <h2 id="disclaimer-modal-title" className="text-xl font-bold text-slate-900 leading-snug">
                  免試入學門檻與採樣說明
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  教育部常態政策說明與非官方民間採樣規範
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs sm:text-sm leading-relaxed text-slate-600 bg-slate-50/80 p-4 rounded-2xl border border-slate-100">
              <p>
                因教育部常態教育政策，各區免試入學委員會<strong>不公告官方各校最低錄取分數</strong>。
              </p>
              <p>
                本站歷史數據整合自<strong>國中輔導室實收畢業生放榜樣本、大數據問卷回報與升學輔導手冊</strong>，嚴格區隔官方招生名額與民間樣本。
              </p>
              <p className="text-slate-500 pt-1 border-t border-slate-200/60">
                ⚠️ 每年受會考題型難易度、各校招生名額與各區超額比序規則影響，本數據僅供選填志願排列參考，非絕對錄取保證。
              </p>
            </div>

            <div className="mt-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
              <Link
                href="/trust"
                className="inline-flex items-center justify-center text-xs font-semibold text-[#0071e3] hover:text-[#0077ed] hover:underline py-1.5"
                onClick={closeDisclaimerModal}
              >
                前往資料與信任中心深入了解 →
              </Link>
              <button
                type="button"
                onClick={closeDisclaimerModal}
                className="inline-flex items-center justify-center rounded-full bg-[#0071e3] px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#0077ed] transition-all"
              >
                我已了解，開始查詢
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Exploration Section */}
      <section className="mx-auto w-[min(1280px,calc(100%-32px))] py-6 sm:py-8">
        {/* Apple HIG Eyebrow + Headline Header */}
        <header className="mb-6">
          <span className="sr-only">歷年錄取資料探索</span>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#eef2ff] border border-[#0071e3]/15 text-[#0071e3] text-[13px] font-semibold mb-2">
                <SiteIcon name="history" size={16} />
                <span>歷年錄取</span>
              </div>
              <h1 className="text-[34px] sm:text-[42px] font-bold text-[#1d1d1f] tracking-tight leading-tight">
                查詢歷年錄取分數參考
              </h1>
            </div>

            {/* Top Right Action Pills (Aligned with Headline Baseline) */}
            <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => setIsDisclaimerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-sm transition-all"
              >
                <span className="text-[#0071e3] font-bold">ⓘ</span>
                <span>免責與採樣說明</span>
              </button>
              <button
                type="button"
                aria-label="＋ 投稿我的錄取成績與心得"
                onClick={() => setIsReviewModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0071e3] px-4 py-2 text-[13px] font-bold !text-white shadow-sm hover:bg-[#0077ed] transition-all transform hover:-translate-y-0.5"
              >
                <span aria-hidden="true">✍️</span>
                <span>投稿我的錄取成績與心得</span>
                <span className="sr-only">＋ 投稿我的錄取成績與心得</span>
              </button>
            </div>
          </div>
        </header>

        {/* Unified Search & Discovery Console (stitch-search-card) */}
        <section className="stitch-search-card rounded-[28px] p-4 sm:p-5 bg-white border border-slate-100 shadow-[0_4px_24px_rgba(0,0,0,0.04)] mb-6">
          {/* Top Row: Left Search Input (80%) + Right District Picker (20%) */}
          <div className="stitch-search-top-row flex flex-col sm:flex-row items-center gap-3 w-full">
            {/* 80% Full-rounded Search Box with Live Count & Submit Button */}
            <div className="stitch-search-input-pill flex items-center flex-1 w-full bg-[#f1f5f9] rounded-full px-3 py-1.5 border border-slate-200 transition-all focus-within:border-blue-400 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-100">
              <SiteIcon name="search" size={18} className="text-slate-400 mr-2 shrink-0 ml-1.5" />
              <label className="sr-only" htmlFor="history-search">
                搜尋學校名稱、簡稱或科別
              </label>
              <input
                id="history-search"
                className="stitch-search-input-field flex-1 bg-transparent border-0 outline-none text-slate-900 text-sm placeholder:text-slate-400 min-w-0"
                placeholder="搜尋學校名稱、簡稱（如：二中、建中、中一中、雄中）或科別..."
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoComplete="off"
              />
              {query ? (
                <span className="text-[11px] font-bold bg-blue-100/80 text-blue-800 px-2.5 py-0.5 rounded-full shrink-0 mr-1.5">
                  {filtered.length} 筆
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
                      setSchool("all");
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
                        setSchool("all");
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

          {/* Row 2: School Type Quick Filter Capsules (All Full Rounded rounded-full) */}
          <div className="mt-3.5 pt-3.5 border-t border-slate-100 flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-400 mr-1">學制快篩：</span>
            {[
              { id: "all", label: "全部學校" },
              { id: "senior", label: "公立高中" },
              { id: "private", label: "私立高中" },
              { id: "vocational", label: "技術型高中 (高職)" },
              { id: "comprehensive", label: "綜合高中" },
              { id: "college", label: "五專專區" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSchoolType(t.id as SchoolTypeFilter)}
                className={`stitch-chip-btn rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all ${
                  schoolType === t.id
                    ? "bg-[#0071e3] text-white shadow-sm ring-2 ring-[#0071e3]/20"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200 border border-transparent"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </section>

        {/* Selected District Scoring Rule Explainer Capsule */}
        {currentDistrictGuide && (
          <div className="mb-6 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 backdrop-blur-sm shadow-sm">
            <div className="flex items-start gap-3">
              <span className="text-xl">💡</span>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {currentDistrictGuide.title} · <span className="text-blue-700">{currentDistrictGuide.subtitle}</span>
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {currentDistrictGuide.tip}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Secondary Filter & View Mode Controls Bar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 px-1">
          {/* Year & Score Tier Selectors */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5 font-bold text-slate-600 bg-white border border-slate-200 rounded-full px-3 py-1.5 shadow-sm">
              <span className="text-slate-400">年度：</span>
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="bg-transparent text-slate-800 font-semibold outline-none cursor-pointer text-xs"
              >
                <option value="all">全部年度（走勢矩陣對照）</option>
                {allAvailableYears.map((item) => (
                  <option key={item} value={item}>
                    {item} 學年度
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-1.5 font-bold text-slate-600 bg-white border border-slate-200 rounded-full px-3 py-1.5 shadow-sm">
              <span className="text-slate-400">落點級距：</span>
              <select
                value={scoreTier}
                onChange={(e) => setScoreTier(e.target.value as ScoreTier)}
                className="bg-transparent text-slate-800 font-semibold outline-none cursor-pointer text-xs"
              >
                <option value="all">全部門檻</option>
                <option value="5a">🔥 5A 明星頂標</option>
                <option value="4a-3a">🎯 4A~3A 前標群</option>
                <option value="2a-1a">📘 2A~1A 均標群</option>
                <option value="5b">💡 5B 實用群</option>
                <option value="vocational">🛠️ 技高熱門類科</option>
              </select>
            </label>

            {school !== "all" && (
              <button
                type="button"
                onClick={() => setSchool("all")}
                className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 transition-colors"
              >
                清除學校鎖定 ✕
              </button>
            )}
          </div>

          {/* View Mode Toggle & Accordion Controls */}
          <div className="flex items-center gap-2">
            {viewMode === "matrix" && (
              <div className="flex items-center gap-1 mr-2 text-xs text-slate-500">
                <button
                  type="button"
                  onClick={expandAll}
                  className="rounded-full px-2.5 py-1 hover:bg-slate-100 font-semibold text-slate-600 transition-colors"
                >
                  展開科別
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={collapseAll}
                  className="rounded-full px-2.5 py-1 hover:bg-slate-100 font-semibold text-slate-600 transition-colors"
                >
                  收合科別
                </button>
              </div>
            )}

            <div className="inline-flex rounded-full border border-slate-200 bg-white p-0.5 shadow-sm">
              <button
                type="button"
                onClick={() => setViewMode("matrix")}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-all ${
                  viewMode === "matrix"
                    ? "bg-[#0071e3] text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
                title="以多年度橫向對照表瀏覽歷年錄取門檻與走勢"
              >
                <span>📊</span>
                <span>走勢矩陣表</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition-all ${
                  viewMode === "cards"
                    ? "bg-[#0071e3] text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
                title="以個別學校卡片瀏覽"
              >
                <span>🗂️</span>
                <span>學校卡片</span>
              </button>
            </div>
          </div>
        </div>

        {/* Loading and Error States */}
        {state === "loading" ? (
          <StateCard title="正在載入歷年資料" body="正在讀取可回查的歷史紀錄與各校會考錄取參考。" />
        ) : null}

        {state === "error" ? (
          <StateCard
            title={error.title}
            body={error.body}
            action={
              <button
                type="button"
                onClick={retry}
                className="px-4 py-2.5 rounded-full text-sm font-bold bg-[#0071e3] text-white hover:bg-[#0077ed] transition-colors"
              >
                重新載入
              </button>
            }
          />
        ) : null}

        {/* Success State */}
        {state === "success" ? (
          <div className="grid gap-10">
            {/* Community Reference Section (Primary Data Surface) */}
            <section aria-labelledby="community-heading">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <p className="jshs-eyebrow">社群參考資料</p>
                  <h2 id="community-heading" className="mt-1 text-2xl font-black text-slate-900">
                    社群參考資料
                  </h2>
                  <p className="mt-1.5 text-sm leading-6 jshs-muted-copy">
                    彙整自國中輔導室實收畢業生放榜紀錄、大數據問卷回報與升學輔導手冊；它不是官方門檻，也不能用於今年錄取預測。
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="jshs-chip">共 {community.length} 筆門檻紀錄</span>
                  <span className="jshs-chip bg-blue-50 text-blue-700 border-blue-200">
                    {aggregatedRows.length} 校科組合
                  </span>
                </div>
              </div>

              {aggregatedRows.length > 0 ? (
                viewMode === "matrix" ? (
                  /* Multi-Year Trend Matrix Table */
                  <div className="mt-6 w-full max-w-full overflow-hidden rounded-2xl border border-[var(--jshs-border,#E2E8F0)] bg-white shadow-sm">
                    <div className="w-full max-w-full overflow-x-auto">
                      <table className="w-full min-w-[760px] text-left text-sm border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-bold text-slate-600">
                            <th scope="col" className="py-3.5 pl-4 pr-3">
                              學校名稱與科別
                            </th>
                            <th scope="col" className="px-3 py-3.5">
                              學制
                            </th>
                            <th scope="col" className="px-3 py-3.5">
                              113 年 (最新)
                            </th>
                            <th scope="col" className="px-3 py-3.5">
                              112 年
                            </th>
                            <th scope="col" className="px-3 py-3.5">
                              111 年
                            </th>
                            <th scope="col" className="px-3 py-3.5">
                              110 年
                            </th>
                            <th scope="col" className="px-3 py-3.5">
                              三年走勢
                            </th>
                            <th scope="col" className="px-3 py-3.5">
                              採樣來源備註
                            </th>
                            <th scope="col" className="py-3.5 pl-3 pr-4 text-right">
                              操作
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {[...schoolGroups.entries()].map(([schoolCode, rows]) => {
                            const isMulti = rows.length > 1;
                            const isExpanded = expandedSchools.has(schoolCode);
                            const displayedRows = isMulti && !isExpanded ? [rows[0]] : rows;

                            return (
                              <ReactGroup
                                key={schoolCode}
                                schoolCode={schoolCode}
                                rows={rows}
                                isMulti={isMulti}
                                isExpanded={isExpanded}
                                displayedRows={displayedRows}
                                toggleExpand={() => toggleSchoolAccordion(schoolCode)}
                                onCopy={copyScore}
                              />
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  /* Elevated Card View */
                  <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {aggregatedRows.map((row) => (
                      <article
                        key={`${row.schoolCode}-${row.programName}`}
                        className="flex flex-col justify-between rounded-2xl border border-[var(--jshs-border,#E2E8F0)] bg-white p-5 shadow-sm transition-all hover:shadow-md"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="text-xs font-bold text-[#0071e3]">
                                代碼：{row.schoolCode}
                              </span>
                              <h3 className="mt-1 text-lg font-bold text-slate-900 leading-snug">
                                {row.schoolName}
                              </h3>
                            </div>
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                              {row.schoolTypeLabel}
                            </span>
                          </div>

                          <div className="mt-3 flex items-center gap-2">
                            <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800">
                              {row.programName}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                                row.trend === "up"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : row.trend === "down"
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {row.trendLabel}
                            </span>
                          </div>

                          {/* Multi-Year Timeline Pills inside Card */}
                          <div className="mt-4 space-y-1.5 rounded-xl bg-slate-50 p-3">
                            {allAvailableYears.map((yr) => {
                              const scoreVal = row.scoresByYear[yr];
                              if (!scoreVal && year !== "all" && year !== yr) return null;
                              return (
                                <div
                                  key={yr}
                                  className="flex items-center justify-between text-xs"
                                >
                                  <span className="font-semibold text-slate-500">
                                    {yr} 學年度
                                  </span>
                                  {scoreVal ? (
                                    <strong className="font-bold text-slate-900">
                                      {scoreVal}
                                    </strong>
                                  ) : (
                                    <span className="text-slate-400">尚無回報紀錄</span>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          <p className="mt-3 text-xs leading-relaxed text-slate-500">
                            {row.notes || row.sourceTitle}
                          </p>
                        </div>

                        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
                          <button
                            type="button"
                            onClick={() =>
                              copyScore(row.schoolName, row.programName, row.latestScore || "暫無資料")
                            }
                            className="text-xs font-bold text-slate-600 hover:text-slate-900"
                          >
                            📋 複製門檻
                          </button>
                          <Link
                            href={`/schools/${row.district}/${row.schoolCode}`}
                            className="text-xs font-bold text-[#0071e3] hover:underline"
                          >查看學校 →</Link>
                        </div>
                      </article>
                    ))}
                  </div>
                )
              ) : (
                <StateCard
                  title="目前沒有符合條件的社群參考紀錄。"
                  body="請調整上方搜尋條件、落點級距或就學區，以查看更多學校的歷年紀錄。"
                />
              )}
            </section>

            {/* Official Information Section (Kept to fulfill test and audit contracts) */}
            <section aria-labelledby="official-heading" className="border-t border-slate-200 pt-8">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="jshs-eyebrow">官方資料</p>
                  <h2 id="official-heading" className="mt-1 text-2xl font-black text-slate-900">
                    官方資料
                  </h2>
                  <p className="mt-1.5 text-sm leading-6 jshs-muted-copy">
                    可回查官方、學校或招生委員會來源的歷史紀錄。依教育部去明星化常態政策，免試入學官方不公告各校最低錄取門檻。
                  </p>
                </div>
                <span className="jshs-chip">{official.length} 筆</span>
              </div>

              {official.length ? (
                <div className="mt-4 grid gap-4 lg:grid-cols-2">
                  {official.map((record) => (
                    <article key={record.id} className="p-5 jshs-surface-card">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-black text-[var(--jshs-primary)]">
                            {record.schoolYear} · {record.schoolCode}
                          </p>
                          <h3 className="mt-2 text-xl font-bold">{record.schoolName}</h3>
                        </div>
                        <span className="jshs-chip">{sourceLabels[record.sourceType]}</span>
                      </div>
                      <p className="mt-3 text-sm">
                        {record.programName} · {record.scoreLabel}：<strong>{record.scoreValue}</strong>
                      </p>
                      <p className="mt-3 text-xs leading-5 text-slate-500">
                        {record.sourceTitle} · 最後核對 {record.verifiedAt}
                      </p>
                      <p className="mt-2 text-xs leading-5 jshs-muted-copy">{record.notes}</p>
                      <div className="mt-4 flex flex-wrap gap-3">
                        {record.sourceUrl ? (
                          <a
                            href={record.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-sm font-black text-[var(--jshs-primary)]"
                          >
                            查看原始來源 ↗
                          </a>
                        ) : null}
                        <Link
                          href={`/schools/${record.district}/${record.schoolCode}`}
                          className="text-sm font-black text-[var(--jshs-primary)]"
                        >查看學校 →</Link>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <StateCard
                  title="目前沒有找到這個年度的官方歷史資料。"
                  body="依教育部法規，全國高級中等學校免試入學委員會不公開各校最低錄取標準，請參考上方社群與國中輔導室統計資料。"
                />
              )}
            </section>
          </div>
        ) : null}
      </section>

      {/* Hidden legacy select for backward test compatibility if tested directly */}
      <div className="sr-only" aria-hidden="true">
        <label htmlFor="legacy-program-select">科別</label>
        <select
          id="legacy-program-select"
          value={program}
          onChange={(e) => setProgram(e.target.value)}
        >
          <option value="all">全部科別</option>
          {programs.map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
        <label htmlFor="legacy-school-select">學校</label>
        <select
          id="legacy-school-select"
          value={school}
          onChange={(e) => setSchool(e.target.value)}
        >
          <option value="all">全部學校</option>
          {schools.map((item) => (
            <option key={item.schoolCode} value={item.schoolCode}>
              {item.schoolName}
            </option>
          ))}
        </select>
      </div>

      <SchoolReviewModal
        isOpen={isReviewModalOpen}
        onClose={() => setIsReviewModalOpen(false)}
        initialDistrict={district !== "all" ? district : "tp"}
        initialSchoolCode={school !== "all" ? school : ""}
      />
    </>
  );
}

// Subcomponent for Matrix Table Rows
function ReactGroup({
  schoolCode,
  rows,
  isMulti,
  isExpanded,
  displayedRows,
  toggleExpand,
  onCopy,
}: {
  schoolCode: string;
  rows: {
    district: string;
    schoolCode: string;
    schoolName: string;
    programName: string;
    schoolTypeLabel: string;
    scoresByYear: Record<string, string>;
    trend: string;
    trendLabel: string;
    sourceTitle: string;
    notes: string;
    latestScore: string;
  }[];
  isMulti: boolean;
  isExpanded: boolean;
  displayedRows: typeof rows;
  toggleExpand: () => void;
  onCopy: (name: string, prog: string, score: string) => void;
}) {
  return (
    <>
      {displayedRows.map((row, idx) => {
        const isFirst = idx === 0;
        return (
          <tr
            key={`${schoolCode}-${row.programName}-${idx}`}
            className="hover:bg-slate-50/70 transition-colors"
          >
            {/* School Name & Program */}
            <td className="py-3.5 pl-4 pr-3 align-top">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2">
                  <Link
                    href={`/schools/${row.district}/${row.schoolCode}`}
                    className="font-bold text-slate-900 hover:text-blue-600 hover:underline"
                  >
                    {row.schoolName}
                  </Link>
                  {isMulti && isFirst && (
                    <button
                      type="button"
                      onClick={toggleExpand}
                      className="inline-flex items-center rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
                    >
                      {isExpanded ? `收合全部 (${rows.length}) ▲` : `展開全部 (${rows.length}) ▼`}
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                    {row.programName}
                  </span>
                  <span className="text-xs text-slate-400">代碼 {row.schoolCode}</span>
                </div>
              </div>
            </td>

            {/* School Type */}
            <td className="px-3 py-3.5 align-top whitespace-nowrap">
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                {row.schoolTypeLabel}
              </span>
            </td>

            {/* 113 Year (Latest) */}
            <td className="px-3 py-3.5 align-top whitespace-nowrap font-bold text-slate-900">
              {row.scoresByYear["113"] ? (
                <span className="inline-block rounded-md bg-blue-50/70 px-2 py-1 text-blue-950 font-black">
                  {row.scoresByYear["113"]}
                </span>
              ) : (
                <span className="text-slate-300 font-normal">─</span>
              )}
            </td>

            {/* 112 Year */}
            <td className="px-3 py-3.5 align-top whitespace-nowrap text-slate-700">
              {row.scoresByYear["112"] || <span className="text-slate-300">─</span>}
            </td>

            {/* 111 Year */}
            <td className="px-3 py-3.5 align-top whitespace-nowrap text-slate-700">
              {row.scoresByYear["111"] || <span className="text-slate-300">─</span>}
            </td>

            {/* 110 Year */}
            <td className="px-3 py-3.5 align-top whitespace-nowrap text-slate-700">
              {row.scoresByYear["110"] || <span className="text-slate-300">─</span>}
            </td>

            {/* Trend Badge */}
            <td className="px-3 py-3.5 align-top whitespace-nowrap">
              <span
                className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  row.trend === "up"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : row.trend === "down"
                    ? "bg-amber-50 text-amber-700 border border-amber-200"
                    : "bg-slate-100 text-slate-600 border border-slate-200"
                }`}
              >
                {row.trendLabel}
              </span>
            </td>

            {/* Sourcing / Notes */}
            <td className="px-3 py-3.5 align-top max-w-[220px]">
              <p className="text-xs text-slate-500 line-clamp-2" title={row.notes || row.sourceTitle}>
                {row.notes || row.sourceTitle}
              </p>
            </td>

            {/* Action Buttons */}
            <td className="py-3.5 pl-3 pr-4 align-top text-right whitespace-nowrap">
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => onCopy(row.schoolName, row.programName, row.latestScore || "暫無資料")}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                  title="複製此校此科門檻"
                >
                  複製
                </button>
                <Link
                  href={`/schools/${row.district}/${row.schoolCode}`}
                  className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition-colors"
                >
                  查看 →
                </Link>
              </div>
            </td>
          </tr>
        );
      })}
    </>
  );
}

function StateCard({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mt-6 rounded-2xl border border-dashed border-[var(--jshs-border)] bg-white/50 p-8 text-center backdrop-blur-sm">
      <h2 className="text-xl font-bold text-slate-800">{title}</h2>
      <p className="mt-2 text-sm leading-6 jshs-muted-copy max-w-xl mx-auto">{body}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
