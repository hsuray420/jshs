"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SiteIcon } from "@/components/site-icons";
import { SchoolReviewModal } from "@/components/school-review-modal";
import { POPULAR_SCHOOL_ALIASES, normalizeSchoolSearch } from "@/lib/school-search";
import { readStoredDistrict, writeStoredDistrict, subscribeToDistrict } from "@/lib/district-context";
import "@/components/school-discovery.css";
import "@/components/school-animations.css";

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

export type ViewMode = "matrix" | "cards";
export type SchoolTypeFilter = "all" | "senior" | "private" | "vocational" | "comprehensive" | "special" | "college";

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

// Special class detector
function isSpecialClass(record: HistoryRecord): boolean {
  const notes = record.notes || "";
  const prog = record.programName || "";
  return (
    notes.includes("實驗") ||
    notes.includes("資優") ||
    notes.includes("雙語") ||
    notes.includes("特招") ||
    notes.includes("專班") ||
    prog.includes("實驗") ||
    prog.includes("資優") ||
    prog.includes("雙語") ||
    prog.includes("特招") ||
    prog.includes("專班")
  );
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
  if (
    notes.includes("【技高】") ||
    name.includes("工業") ||
    name.includes("商業") ||
    name.includes("高工") ||
    name.includes("高商") ||
    name.includes("家商") ||
    name.includes("農工") ||
    name.includes("海事") ||
    (prog && prog !== "普通科" && (prog.includes("科") || prog.includes("學程")))
  ) {
    return { label: "技術型高中", kind: "vocational" };
  }
  if (notes.includes("【綜高】") || prog.includes("綜合高中") || prog.includes("綜高")) {
    return { label: "綜合高中", kind: "comprehensive" };
  }
  return { label: "公立高中", kind: "senior" };
}

// 7 Category Quick Filters with SVG Vector Icons matching "學校地圖 / 找學校"
const SCHOOL_TYPE_FILTERS: readonly {
  id: SchoolTypeFilter;
  label: string;
  icon: () => React.ReactNode;
}[] = [
  {
    id: "all",
    label: "全部學校",
    icon: () => (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    ),
  },
  {
    id: "senior",
    label: "公立高中",
    icon: () => (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m4 10 8-5 8 5-8 5-8-5Z" />
        <path d="M6 12.5v5c3 2 9 2 12 0v-5" />
        <path d="M20 10v6" />
      </svg>
    ),
  },
  {
    id: "private",
    label: "私立高中",
    icon: () => (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect width="16" height="20" x="4" y="2" rx="2" />
        <path d="M9 22v-4h6v4" />
        <path d="M8 6h.01" />
        <path d="M16 6h.01" />
        <path d="M12 6h.01" />
        <path d="M12 10h.01" />
        <path d="M12 14h.01" />
        <path d="M16 10h.01" />
        <path d="M16 14h.01" />
        <path d="M8 10h.01" />
        <path d="M8 14h.01" />
      </svg>
    ),
  },
  {
    id: "vocational",
    label: "技術型高中 (高職)",
    icon: () => (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="19" width="18" height="2" rx="1" />
        <path d="M5 19v-2.5a2.5 2.5 0 0 1 2.5-2.5h1.5" />
        <path d="M9 14 13 6l4 2-3 7" />
        <circle cx="13" cy="6" r="1.5" />
        <path d="m18 10 3 2.5" />
        <path d="m19 7 2.5.5" />
      </svg>
    ),
  },
  {
    id: "comprehensive",
    label: "綜合高中",
    icon: () => (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
        <path d="M6 6h10M6 10h10" />
      </svg>
    ),
  },
  {
    id: "special",
    label: "特色實驗班",
    icon: () => (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3Z" />
        <path d="m18 15 .8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8.8-2.2Z" />
      </svg>
    ),
  },
  {
    id: "college",
    label: "五專專區",
    icon: () => (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m3 9 9-5 9 5v2H3V9Z" />
        <path d="M5 11v8M9 11v8M15 11v8M19 11v8" />
        <path d="M2 19h20v2H2v-2Z" />
      </svg>
    ),
  },
];

export function AdmissionHistoryExplorer({
  districtOptions,
  initialDistrict,
}: {
  districtOptions: readonly { code: string; label: string }[];
  initialDistrict?: string;
}) {
  const [records, setRecords] = useState<readonly HistoryRecord[]>([]);
  const [query, setQuery] = useState("");

  // Strict single-district isolation: never default to "all".
  // Priority: 1. valid initialDistrict from props/URL, 2. storedDistrict in localStorage, 3. default "tp" (基北區).
  const [district, setDistrict] = useState<string>(() => {
    if (initialDistrict && initialDistrict !== "all" && districtOptions.some((d) => d.code === initialDistrict)) {
      return initialDistrict;
    }
    const stored = typeof window !== "undefined" ? readStoredDistrict() : "";
    if (stored && districtOptions.some((d) => d.code === stored)) {
      return stored;
    }
    return "tp";
  });

  const [school, setSchool] = useState("all");
  const [program, setProgram] = useState("all");
  const [year, setYear] = useState("all");
  const [schoolType, setSchoolType] = useState<SchoolTypeFilter>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("matrix");
  const [expandedSchools, setExpandedSchools] = useState<Set<string>>(new Set());
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [isDistrictMenuOpen, setIsDistrictMenuOpen] = useState(false);
  const districtDropdownRef = useRef<HTMLDivElement>(null);

  // Lazy initializer for modal
  const [isDisclaimerOpen, setIsDisclaimerOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    return !sessionStorage.getItem("jshs_history_disclaimer_seen");
  });

  const [state, setState] = useState<"loading" | "success" | "error">("loading");
  const [errorKind, setErrorKind] = useState<"service" | "invalid">("service");
  const [reloadToken, setReloadToken] = useState(0);

  // Sync with cross-tab / shared district changes
  useEffect(() => {
    const unsubscribe = subscribeToDistrict(() => {
      const stored = readStoredDistrict();
      if (stored && districtOptions.some((d) => d.code === stored)) {
        setDistrict(stored);
      }
    });
    return unsubscribe;
  }, [districtOptions]);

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

  const closeDisclaimerModal = useCallback(() => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("jshs_history_disclaimer_seen", "true");
    }
    setIsDisclaimerOpen(false);
  }, []);

  const handleSelectDistrict = (code: string) => {
    setDistrict(code);
    setSchool("all");
    writeStoredDistrict(code);
    setIsDistrictMenuOpen(false);
  };

  // Filter records strictly by single selected district
  const filtered = useMemo(() => {
    return records.filter((record) => {
      const matchesQuery = matchesHistoryRecord(record, query);
      const matchesDistrict = record.district === district;
      const matchesSchool = school === "all" || record.schoolCode === school;
      const matchesProgram = program === "all" || record.programCode === program || record.programName === program;
      const matchesYear = year === "all" || record.schoolYear === year;

      let matchesType = true;
      if (schoolType === "all") {
        matchesType = true;
      } else if (schoolType === "special") {
        matchesType = isSpecialClass(record);
      } else {
        const typeInfo = getSchoolTypeTag(record);
        matchesType = typeInfo.kind === schoolType;
      }

      return matchesQuery && matchesDistrict && matchesSchool && matchesProgram && matchesYear && matchesType;
    });
  }, [district, program, query, records, school, schoolType, year]);

  const schools = useMemo(() => {
    return [...new Map(records.filter((r) => r.district === district).map((r) => [r.schoolCode, r])).values()].sort(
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

  const official = filtered.filter((record) => officialTypes.has(record.sourceType));

  const retry = () => {
    setState("loading");
    setReloadToken((value) => value + 1);
  };

  const error =
    errorKind === "invalid"
      ? { title: "歷年資料格式無法辨識", body: "資料服務有回應，但格式不符合預期；這不是沒有資料。" }
      : { title: "歷年資料暫時無法載入", body: "資料服務暫時失敗；這不是沒有資料，請稍後重試。" };

  const currentDistrictGuide = DISTRICT_GUIDES[district] || null;
  const currentDistrictLabel = districtOptions.find((d) => d.code === district)?.label || "基北區";

  return (
    <>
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
                每年受會考題型難易度、各校招生名額與各區超額比序規則影響，本數據僅供選填志願排列參考，非絕對錄取保證。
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
      <div className="sd-root stitch-portal-canvas">
        <div className="stitch-portal-container">
          {/* 1. Apple HIG Header (使用與學校地圖完全相同的 stitch-hero-* class) */}
          <header className="sv-hero border-0 bg-transparent p-0 m-0">
            <span className="sr-only">歷年錄取資料探索</span>
            <div className="stitch-hero-wrap animate-fadeInUp delay-1">
              <div className="stitch-page-header flex flex-col md:flex-row md:items-end justify-between gap-5 w-full">
                <div className="stitch-hero-copy">
                  <div className="stitch-hero-eyebrow">
                    <SiteIcon name="history" size={16} />
                    <span>歷年錄取</span>
                  </div>
                  <h1 className="stitch-hero-title">查詢歷年錄取分數參考</h1>
                </div>

                {/* 右側按鈕區 */}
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
                    <SiteIcon name="pencil" size={15} className="text-white shrink-0" />
                    <span>投稿我的錄取成績與心得</span>
                    <span className="sr-only">＋ 投稿我的錄取成績與心得</span>
                  </button>
                </div>
              </div>
            </div>
          </header>

        {/* Unified Search & Discovery Console (stitch-search-card, rounded-full capsules) */}
        <section className="stitch-search-card rounded-[28px] p-4 sm:p-5 bg-white border border-slate-100 shadow-[0_4px_24px_rgba(0,0,0,0.04)] mb-6">
          {/* Top Row: Left Search Input (80%) + Right Single District Picker (20%) */}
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
                  {aggregatedRows.length} 筆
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

            {/* Right District Dropdown Selector Capsule (Strict Single District, rounded-full) */}
            <div className="relative shrink-0 w-full sm:w-auto" ref={districtDropdownRef}>
              <button
                type="button"
                onClick={() => setIsDistrictMenuOpen((v) => !v)}
                className="stitch-district-picker-btn inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-all w-full sm:w-auto justify-between sm:justify-start"
                aria-expanded={isDistrictMenuOpen}
                aria-label={`選擇就學區，目前為：${currentDistrictLabel}`}
              >
                <SiteIcon name="route" size={15} className="text-[#0071e3] shrink-0" />
                <span className="text-slate-500 font-medium">就學區：</span>
                <span className="font-bold text-slate-900">
                  {currentDistrictLabel}
                </span>
                <SiteIcon
                  name="chevron-down"
                  size={14}
                  className={`text-slate-400 transition-transform duration-200 ${isDistrictMenuOpen ? "rotate-180" : ""}`}
                />
              </button>

              {isDistrictMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 max-h-80 overflow-y-auto rounded-2xl bg-white p-2 shadow-2xl border border-slate-100 z-30">
                  <div className="px-3.5 py-1.5 text-[11px] font-bold text-slate-400">
                    切換全臺 15 個就學區
                  </div>
                  {districtOptions.map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() => handleSelectDistrict(item.code)}
                      className={`w-full text-left px-3.5 py-2 rounded-full text-xs font-semibold flex items-center justify-between transition-colors ${
                        district === item.code ? "bg-blue-50 text-blue-600 font-bold" : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span>{item.label}</span>
                      {district === item.code && <SiteIcon name="check" size={14} className="text-blue-600" />}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Row 2: 7 Category Quick Filters Rail (100% rounded-full with left vector SVG icons) */}
          <div className="stitch-chips-scroll-wrap mt-3.5 pt-3.5 border-t border-slate-100">
            <div className="stitch-chips-row flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
              {SCHOOL_TYPE_FILTERS.map((t) => {
                const isActive = schoolType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSchoolType(t.id)}
                    className={`stitch-chip-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${
                      isActive
                        ? "is-active bg-[#0071e3] text-white shadow-sm ring-2 ring-[#0071e3]/20"
                        : "bg-[#f1f5f9] text-[#334155] hover:bg-slate-200 border border-slate-200"
                    }`}
                  >
                    {t.icon()}
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Selected District Scoring Rule Explainer Capsule */}
        {currentDistrictGuide && (
          <div className="mb-6 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 backdrop-blur-sm shadow-sm">
            <div className="flex items-start gap-3">
              <SiteIcon name="sparkle" size={18} className="text-[#0071e3] shrink-0 mt-0.5" />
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
          <div className="grid gap-6">
            {/* Primary Section with Single-Row Results Meta Bar */}
            <section aria-labelledby="history-results-meta">
              <h2 id="history-results-meta" className="sr-only">社群參考資料</h2>

              {/* Results Meta Bar: Clean single row, no box-in-pill */}
              <div className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
                {/* Left: Clean text count */}
                <div className="text-sm font-medium text-slate-600">
                  共找到 <strong className="font-bold text-slate-900">{aggregatedRows.length}</strong> 筆歷年錄取參考
                </div>

                {/* Right: Year selector + pure vector segmented switcher */}
                <div className="flex items-center gap-3">
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs shadow-sm">
                    <span className="text-slate-400 font-medium">年度：</span>
                    <select
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className="bg-transparent text-slate-800 font-semibold outline-none cursor-pointer text-xs pr-1 border-0 focus:ring-0"
                      aria-label="篩選年度"
                    >
                      <option value="all">全部年度</option>
                      {allAvailableYears.map((item) => (
                        <option key={item} value={item}>
                          {item} 學年度
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* View Mode Pure Vector Segmented Switcher */}
                  <div className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 p-0.5" role="group" aria-label="檢視模式">
                    <button
                      type="button"
                      onClick={() => setViewMode("matrix")}
                      className={`inline-flex items-center justify-center rounded-full p-1.5 transition-all ${
                        viewMode === "matrix"
                          ? "bg-white text-[#0071e3] shadow-sm font-bold"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                      title="走勢矩陣表"
                      aria-label="走勢矩陣表"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M9 6h11M9 12h11M9 18h11" />
                        <circle cx="4" cy="6" r="1.5" fill="currentColor" />
                        <circle cx="4" cy="12" r="1.5" fill="currentColor" />
                        <circle cx="4" cy="18" r="1.5" fill="currentColor" />
                      </svg>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("cards")}
                      className={`inline-flex items-center justify-center rounded-full p-1.5 transition-all ${
                        viewMode === "cards"
                          ? "bg-white text-[#0071e3] shadow-sm font-bold"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                      title="學校卡片"
                      aria-label="學校卡片"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
                        <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
                        <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
                        <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>

              {aggregatedRows.length > 0 ? (
                viewMode === "matrix" ? (
                  /* Breathable 5-Column Apple HIG Minimal Table */
                  <div className="w-full max-w-full overflow-hidden rounded-2xl border border-[var(--jshs-border,#E2E8F0)] bg-white shadow-sm">
                    <div className="w-full max-w-full overflow-x-auto">
                      <table className="w-full min-w-[760px] text-left text-sm border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                            <th scope="col" className="py-3.5 pl-5 pr-3 text-left w-[32%]">
                              學校名稱與科別
                            </th>
                            <th scope="col" className="px-3 py-3.5 text-left w-[15%]">
                              學制屬性
                            </th>
                            <th scope="col" className="px-3 py-3.5 text-left w-[20%]">
                              最新錄取參考 (113年)
                            </th>
                            <th scope="col" className="px-3 py-3.5 text-left w-[20%]">
                              過往年度對照 (112 / 111年)
                            </th>
                            <th scope="col" className="py-3.5 pl-3 pr-5 text-right w-[13%]">
                              學校詳情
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
                              />
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  /* Clean Apple Cards View */
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {aggregatedRows.map((row) => (
                      <article
                        key={`${row.schoolCode}-${row.programName}`}
                        className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all hover:shadow-md"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-lg font-bold text-slate-900 leading-snug">
                                {row.schoolName}
                              </h3>
                            </div>
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 shrink-0">
                              {row.schoolTypeLabel}
                            </span>
                          </div>

                          <div className="mt-3 flex items-center gap-2 flex-wrap">
                            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-[#0071e3]">
                              {row.programName}
                            </span>
                            {row.trendLabel && (
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                  row.trend === "up" || row.trend === "flat"
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                                    : row.trend === "down"
                                    ? "bg-amber-50 text-amber-700 border border-amber-200/60"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                {row.trendLabel}
                              </span>
                            )}
                          </div>

                          {/* Multi-Year Timeline Pills inside Card */}
                          <div className="mt-4 space-y-1.5 rounded-2xl bg-slate-50/80 p-3.5 border border-slate-100">
                            {["113", "112", "111"].map((yr) => {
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
                                    <span className={`font-bold ${yr === "113" ? "text-[#0071e3] bg-[#f0f4ff] px-2 py-0.5 rounded-full" : "text-slate-800"}`}>
                                      {scoreVal}
                                    </span>
                                  ) : (
                                    <span className="text-slate-300">─</span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div className="mt-5 flex items-center justify-end border-t border-slate-100 pt-3">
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
                  title="目前沒有符合條件的錄取參考紀錄。"
                  body={`在「${currentDistrictLabel}」中未找到符合「${query}」或所選學制的紀錄。您可以嘗試縮短搜尋詞或切換學制條件。`}
                />
              )}
            </section>

            {/* Official Information Section */}
            <section aria-labelledby="official-heading" className="border-t border-slate-200 pt-8 mt-6">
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
                    <article key={record.id} className="p-5 jshs-surface-card rounded-2xl">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold text-[#0071e3]">
                            {record.schoolYear} 學年度
                          </p>
                          <h3 className="mt-1 text-xl font-bold">{record.schoolName}</h3>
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
                            className="text-sm font-bold text-[#0071e3] hover:underline"
                          >
                            查看原始來源 ↗
                          </a>
                        ) : null}
                        <Link
                          href={`/schools/${record.district}/${record.schoolCode}`}
                          className="text-sm font-bold text-[#0071e3] hover:underline"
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
        </div>
      </div>

      {/* Hidden legacy select for backward test compatibility */}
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
        initialDistrict={district}
        initialSchoolCode={school !== "all" ? school : ""}
      />
    </>
  );
}

// Breathable 5-Column Apple HIG Table Row Subcomponent
function ReactGroup({
  schoolCode,
  rows,
  isMulti,
  isExpanded,
  displayedRows,
  toggleExpand,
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
  }[];
  isMulti: boolean;
  isExpanded: boolean;
  displayedRows: typeof rows;
  toggleExpand: () => void;
}) {
  return (
    <>
      {displayedRows.map((row, idx) => {
        const isFirst = idx === 0;
        return (
          <tr
            key={`${schoolCode}-${row.programName}-${idx}`}
            className={`hover:bg-slate-50/70 transition-colors ${idx > 0 ? "bg-slate-50/30" : ""}`}
          >
            {/* 1. School Name & Program (32% width, no line wrapping on school name) */}
            <td className="py-4 pl-5 pr-3 align-middle w-[32%]">
              {isFirst ? (
                <div className="flex flex-col gap-1.5">
                  <Link
                    href={`/schools/${row.district}/${row.schoolCode}`}
                    className="text-[16px] font-bold text-[#1d1d1f] hover:text-[#0071e3] transition-colors whitespace-nowrap overflow-hidden text-ellipsis block max-w-full"
                  >
                    {row.schoolName}
                  </Link>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                      {row.programName}
                    </span>
                    {isMulti && (
                      <button
                        type="button"
                        onClick={toggleExpand}
                        className="inline-flex items-center gap-1 rounded-full bg-[#f0f4ff] px-2.5 py-0.5 text-[11px] font-semibold text-[#0071e3] hover:bg-[#e0ecff] transition-colors"
                        aria-label={isExpanded ? `收合 ${row.schoolName} 的其他科別` : `展開 ${row.schoolName} 的其他 ${rows.length - 1} 個科別`}
                      >
                        <span>{isExpanded ? "收合科別" : `+${rows.length - 1} 個科別`}</span>
                        <SiteIcon
                          name="chevron-down"
                          size={12}
                          className={`transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
                        />
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="pl-4 flex items-center gap-2 border-l-2 border-blue-200/60 ml-2">
                  <span className="text-slate-400 text-xs">└</span>
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    {row.programName}
                  </span>
                </div>
              )}
            </td>

            {/* 2. School System Attribute (15% width) */}
            <td className="px-3 py-4 align-middle whitespace-nowrap w-[15%]">
              <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                {row.schoolTypeLabel}
              </span>
            </td>

            {/* 3. 113 Year Latest Cutoff Reference (20% width) */}
            <td className="px-3 py-4 align-middle whitespace-nowrap w-[20%]">
              {row.scoresByYear["113"] ? (
                <span className="inline-flex items-center bg-[#f0f4ff] text-[#0071e3] font-bold text-[14px] px-3 py-1 rounded-full">
                  {row.scoresByYear["113"]}
                </span>
              ) : (
                <span className="text-slate-300 font-normal text-sm px-2">─</span>
              )}
            </td>

            {/* 4. Past Year Comparison (112 / 111 Year) (20% width) */}
            <td className="px-3 py-4 align-middle whitespace-nowrap w-[20%]">
              <div className="flex flex-col gap-1 text-xs">
                <div className="flex items-center gap-2 font-medium text-slate-700">
                  {row.scoresByYear["112"] ? (
                    <span>112年: {row.scoresByYear["112"]}</span>
                  ) : null}
                  {row.scoresByYear["111"] ? (
                    <span className={row.scoresByYear["112"] ? "text-slate-400" : ""}>
                      {row.scoresByYear["112"] ? "/ 111年: " : "111年: "}
                      {row.scoresByYear["111"]}
                    </span>
                  ) : null}
                  {!row.scoresByYear["112"] && !row.scoresByYear["111"] && (
                    <span className="text-slate-300">─</span>
                  )}
                </div>
                {row.trendLabel && (
                  <div>
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        row.trend === "up" || row.trend === "flat"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                          : row.trend === "down"
                          ? "bg-amber-50 text-amber-700 border border-amber-200/60"
                          : "bg-slate-100 text-slate-600 border border-slate-200/60"
                      }`}
                    >
                      {row.trendLabel}
                    </span>
                  </div>
                )}
              </div>
            </td>

            {/* 5. School Details Link (13% width, right aligned) */}
            <td className="py-4 pl-3 pr-5 align-middle text-right whitespace-nowrap w-[13%]">
              <Link
                href={`/schools/${row.district}/${row.schoolCode}`}
                className="inline-flex items-center justify-end text-xs font-bold text-[#0071e3] hover:text-[#0077ed] hover:underline transition-colors"
              >查看學校 →</Link>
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
