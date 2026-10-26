"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { SchoolReviewModal } from "@/components/school-review-modal";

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
export type SchoolTypeFilter = "all" | "senior" | "vocational" | "comprehensive" | "private";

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

// Determines trend by comparing latest year with prior year
function calculateTrend(scoresByYear: Record<string, string>, years: string[]): { trend: "up" | "down" | "flat" | "single"; label: string } {
  const sortedYears = [...years].sort().reverse();
  const availableYears = sortedYears.filter((y) => scoresByYear[y]);
  if (availableYears.length < 2) return { trend: "single", label: "單年紀錄" };

  const latestYear = availableYears[0];
  const prevYear = availableYears[1];
  const latestStr = scoresByYear[latestYear];
  const prevStr = scoresByYear[prevYear];

  // Try extracting points e.g. "97 點", "97/104", "34.6分"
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

  // Fallback to string equality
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

  if (notes.includes("【私立") || name.includes("私立") || name.includes("財團法人")) {
    return { label: "私立學校", kind: "private" };
  }
  if (notes.includes("【技高】") || name.includes("工業") || name.includes("商業") || name.includes("高工") || name.includes("高商") || name.includes("家商") || name.includes("農工") || name.includes("海事") || (prog && prog !== "普通科" && prog.includes("科"))) {
    return { label: "公立技高", kind: "vocational" };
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

  const [state, setState] = useState<"loading" | "success" | "error">("loading");
  const [errorKind, setErrorKind] = useState<"service" | "invalid">("service");
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;
    fetch("/it_hs/historical-records.json", { headers: { accept: "application/json" } })
      .then(async (response) => {
        if (!response.ok) throw new Error("history_unavailable");
        return response.json() as Promise<Payload>;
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

  // Filter records
  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("zh-TW");
    return records.filter((record) => {
      const text = `${record.schoolName} ${record.schoolCode} ${record.programName} ${record.notes}`.toLocaleLowerCase("zh-TW");
      const matchesQuery = !q || text.includes(q);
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

      {/* Main Exploration Section */}
      <section className="mx-auto w-[min(1200px,calc(100%-32px))] py-6 md:py-10">
        {/* Eyebrow for navigation & tests */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-2">
          <p className="jshs-eyebrow mb-2">歷年錄取資料探索</p>
          <button
            type="button"
            onClick={() => setIsReviewModalOpen(true)}
            className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl bg-[#0071e3] px-3.5 py-2 text-xs md:text-sm font-bold text-white shadow-sm hover:bg-[#0077ed] transition-all transform hover:-translate-y-0.5"
          >
            <span>＋ 投稿我的錄取成績與心得</span>
          </button>
        </div>

        {/* Trust & Transparency Banner (Apple Callout Card) */}
        <div className="mb-6 rounded-2xl border border-[var(--jshs-theme-border,#BFDBFE)] bg-[var(--jshs-theme-surface,#EFF6FF)] p-5 text-slate-800 shadow-sm md:p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white font-bold text-base shadow-sm">
                i
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 md:text-lg">
                  免試入學門檻與採樣說明
                </h2>
                <p className="mt-1 text-xs md:text-sm leading-relaxed text-slate-600">
                  因教育部常態教育政策，各區免試入學委員會<strong>不公告官方各校最低錄取分數</strong>。本站歷史數據整合自<strong>國中輔導室實收畢業生放榜樣本、大數據問卷回報與升學輔導手冊</strong>，嚴格區隔官方招生名額與民間樣本。每年受題型難易與招生名額影響，數據僅供選填志願排列參考，非絕對保證。
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2 pt-2 md:pt-0">
              <button
                type="button"
                onClick={() => setIsReviewModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0071e3] px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#0077ed] transition-colors"
              >
                <span>✍️ 投稿我的成績與心得</span>
              </button>
              <a
                href="https://forms.gle/4w7FjAov89D3csm49"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-700 shadow-sm hover:bg-blue-50 transition-colors"
              >
                <span>📮</span>
                <span>回報/補充錄取分數</span>
              </a>
              <Link
                href="/trust"
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 transition-colors"
              >
                <span>資料與信任中心 →</span>
              </Link>
            </div>
          </div>
        </div>

        {/* District Fast Switcher Tabs (Horizontal Scrollable) */}
        <div className="mb-6">
          <div className="flex items-center justify-between pb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              快速切換就學區
            </span>
            {district !== "all" && (
              <button
                type="button"
                onClick={() => {
                  setDistrict("all");
                  setSchool("all");
                }}
                className="text-xs font-semibold text-blue-600 hover:underline"
              >
                重設為全部就學區
              </button>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
            <button
              type="button"
              onClick={() => {
                setDistrict("all");
                setSchool("all");
              }}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                district === "all"
                  ? "bg-blue-600 text-white shadow-sm ring-2 ring-blue-600/20"
                  : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              全部就學區 ({records.length})
            </button>
            {districtOptions.map((item) => {
              const count = records.filter((r) => r.district === item.code).length;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    setDistrict(item.code);
                    setSchool("all");
                  }}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                    district === item.code
                      ? "bg-blue-600 text-white shadow-sm ring-2 ring-blue-600/20"
                      : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {item.label} {count > 0 ? `(${count})` : ""}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected District Scoring Rule Explainer Capsule */}
        {currentDistrictGuide && (
          <div className="mb-6 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 backdrop-blur-sm">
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

        {/* Score Tier Filter Pills */}
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              會考落點快速級距
            </span>
            <span className="text-xs text-slate-500">
              依各區換算等第快篩可能學校
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { id: "all", label: "全部門檻", desc: "顯示所有紀錄" },
              { id: "5a", label: "🔥 5A 明星頂標", desc: "5A / 90點以上 / 33分+" },
              { id: "4a-3a", label: "🎯 4A~3A 前標群", desc: "4A1B~3A2B / 70~89點 / 28~32分" },
              { id: "2a-1a", label: "📘 2A~1A 均標群", desc: "2A3B~1A4B / 55~69點 / 20~27分" },
              { id: "5b", label: "💡 5B 實用群", desc: "5B / 54點以下 / 20分以下" },
              { id: "vocational", label: "🛠️ 技高熱門類科", desc: "工業、商業、設計、農海類科" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setScoreTier(t.id as ScoreTier)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                  scoreTier === t.id
                    ? "bg-slate-900 text-white shadow-sm ring-2 ring-slate-900/20"
                    : "bg-slate-100/80 text-slate-700 hover:bg-slate-200/80 border border-transparent"
                }`}
                title={t.desc}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Comprehensive Controls Center */}
        <div className="grid gap-3 p-5 jshs-surface-card md:grid-cols-5">
          <label className="grid gap-2 text-sm font-black">
            搜尋
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="學校、科別、代碼或地區"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-normal focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
            />
          </label>

          <Select
            label="就學區"
            value={district}
            onChange={(value) => {
              setDistrict(value);
              setSchool("all");
            }}
            options={[["all", "全部就學區"], ...districtOptions.map((item) => [item.code, item.label] as const)]}
          />

          <Select
            label="學校"
            value={school}
            onChange={setSchool}
            options={[["all", "全部學校"], ...schools.map((item) => [item.schoolCode, item.schoolName] as const)]}
          />

          <Select
            label="科別"
            value={program}
            onChange={setProgram}
            options={[["all", "全部科別"], ...programs]}
          />

          <Select
            label="年度"
            value={year}
            onChange={setYear}
            options={[["all", "全部年度（走勢矩陣對照）"], ...allAvailableYears.map((item) => [item, `${item} 學年度`] as const)]}
          />
        </div>

        {/* Secondary Filter & View Mode Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-1">
          {/* School Type Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-bold text-slate-500 mr-1">學制：</span>
            {[
              { id: "all", label: "全部" },
              { id: "senior", label: "公立高中" },
              { id: "vocational", label: "公立技高" },
              { id: "comprehensive", label: "綜合高中" },
              { id: "private", label: "私立學校" },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setSchoolType(st.id as SchoolTypeFilter)}
                className={`rounded-lg px-2.5 py-1 font-semibold transition-all ${
                  schoolType === st.id
                    ? "bg-blue-100 text-blue-800 border border-blue-300"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          {/* View Mode Toggle & Accordion Controls */}
          <div className="flex items-center gap-2">
            {viewMode === "matrix" && (
              <div className="flex items-center gap-1 mr-2 text-xs text-slate-500">
                <button
                  type="button"
                  onClick={expandAll}
                  className="rounded px-2 py-1 hover:bg-slate-100 font-medium text-slate-600"
                >
                  展開科別
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={collapseAll}
                  className="rounded px-2 py-1 hover:bg-slate-100 font-medium text-slate-600"
                >
                  收合科別
                </button>
              </div>
            )}

            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 shadow-sm">
              <button
                type="button"
                onClick={() => setViewMode("matrix")}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                  viewMode === "matrix"
                    ? "bg-blue-600 text-white shadow-sm"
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
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                  viewMode === "cards"
                    ? "bg-blue-600 text-white shadow-sm"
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
                className="px-4 py-3 text-sm jshs-button-primary"
              >
                重新載入
              </button>
            }
          />
        ) : null}

        {/* Success State */}
        {state === "success" ? (
          <div className="mt-8 grid gap-10">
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
                  <span className="jshs-chip">共 {filtered.length} 筆門檻紀錄</span>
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
                              <span className="text-xs font-bold text-blue-600">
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
                            className="text-xs font-bold text-blue-600 hover:underline"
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

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly (readonly [string, string])[];
}) {
  return (
    <label className="grid gap-2 text-sm font-black">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
      >
        {options.map(([key, text]) => (
          <option key={key} value={key}>
            {text}
          </option>
        ))}
      </select>
    </label>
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
