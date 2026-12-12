import type { AdmissionDistrict } from "@/lib/admission-score";

export type OfficialSourceEntry = {
  code: AdmissionDistrict;
  districtName: string;
  committeeName: string;
  sourceUrl: string;
  regulationName: string;
  totalScore: number;
  breakdown: string;
  officialYear: string;
};

export const OFFICIAL_RULE_SOURCES: readonly OfficialSourceEntry[] = [
  {
    code: "tp",
    districtName: "基北區",
    committeeName: "基北區高級中等學校免試入學委員會",
    sourceUrl: "https://ttk.entry.edu.tw/",
    regulationName: "基北區高級中等學校免試入學作業要點",
    totalScore: 108,
    breakdown: "志願序 36 分 · 多元學習 36 分 · 國中教育會考 36 分",
    officialYear: "115 / 116 學年度",
  },
  {
    code: "ct",
    districtName: "中投區",
    committeeName: "中投區高級中等學校免試入學委員會",
    sourceUrl: "https://ct.entry.edu.tw/",
    regulationName: "中投區高級中等學校免試入學作業要點",
    totalScore: 100,
    breakdown: "志願序 30 分 · 多元學習 27 分 · 會考 30 分 · 就近入學 10 分 · 弱勢 3 分（會考 111 點制）",
    officialYear: "115 / 116 學年度",
  },
  {
    code: "taoyuan-lienchiang",
    districtName: "桃連區",
    committeeName: "桃連區高級中等學校免試入學委員會",
    sourceUrl: "https://tyc.entry.edu.tw/",
    regulationName: "桃連區高級中等學校免試入學超額比序作業要點",
    totalScore: 100,
    breakdown: "適性輔導 32 分 · 多元學習 35 分 · 國中教育會考 33 分（會考 33 點制）",
    officialYear: "115 / 116 學年度",
  },
  {
    code: "hsinchu-miaoli",
    districtName: "竹苗區",
    committeeName: "竹苗區高級中等學校免試入學委員會",
    sourceUrl: "https://shs.k12ea.gov.tw/site/adapt-k12ea",
    regulationName: "竹苗區高級中等學校免試入學超額比序作業要點",
    totalScore: 100,
    breakdown: "志願序 30 分 · 多元學習表現 40 分 · 國中教育會考 30 分",
    officialYear: "115 / 116 學年度",
  },
  {
    code: "changhua",
    districtName: "彰化區",
    committeeName: "彰化區高級中等學校免試入學委員會",
    sourceUrl: "https://chc.entry.edu.tw/",
    regulationName: "彰化區免試入學超額比序原則與計分表",
    totalScore: 135,
    breakdown: "志願序 45 分 · 多元學習表現 45 分 · 國中教育會考 45 分",
    officialYear: "115 / 116 學年度",
  },
  {
    code: "yunlin",
    districtName: "雲林區",
    committeeName: "雲林區高級中等學校免試入學委員會",
    sourceUrl: "https://shs.k12ea.gov.tw/site/adapt-k12ea",
    regulationName: "雲林區高級中等學校免試入學作業要點",
    totalScore: 100,
    breakdown: "志願序 30 分 · 多元學習 40 分 · 國中教育會考 30 分",
    officialYear: "115 / 116 學年度",
  },
  {
    code: "chiayi",
    districtName: "嘉義區",
    committeeName: "嘉義區高級中等學校免試入學委員會",
    sourceUrl: "https://shs.k12ea.gov.tw/site/adapt-k12ea",
    regulationName: "嘉義區高級中等學校免試入學作業要點",
    totalScore: 100,
    breakdown: "志願序 35 分 · 多元學習 35 分 · 國中教育會考 30 分",
    officialYear: "115 / 116 學年度",
  },
  {
    code: "tainan",
    districtName: "臺南區",
    committeeName: "臺南區高級中等學校免試入學委員會",
    sourceUrl: "https://tn.entry.edu.tw/",
    regulationName: "臺南區免試入學超額比序作業要點",
    totalScore: 108,
    breakdown: "志願序 12 分 · 多元學習 50 分 · 會考 36 分 · 就近入學 10 分",
    officialYear: "115 / 116 學年度",
  },
  {
    code: "kaohsiung",
    districtName: "高雄區",
    committeeName: "高雄區高級中等學校免試入學委員會",
    sourceUrl: "https://kh.entry.edu.tw/",
    regulationName: "高雄區免試入學超額比序作業要點",
    totalScore: 100,
    breakdown: "多元發展項目 40 分 · 志願序 30 分 · 國中教育會考 30 分（會考 35 點制）",
    officialYear: "115 / 116 學年度",
  },
  {
    code: "pingtung",
    districtName: "屏東區",
    committeeName: "屏東區高級中等學校免試入學委員會",
    sourceUrl: "https://shs.k12ea.gov.tw/site/adapt-k12ea",
    regulationName: "屏東區高級中等學校免試入學作業要點",
    totalScore: 100,
    breakdown: "志願序 30 分 · 多元學習 40 分 · 國中教育會考 30 分",
    officialYear: "115 / 116 學年度",
  },
  {
    code: "ilan",
    districtName: "宜蘭區",
    committeeName: "宜蘭區高級中等學校免試入學委員會",
    sourceUrl: "https://shs.k12ea.gov.tw/site/adapt-k12ea",
    regulationName: "宜蘭區高級中等學校免試入學作業要點",
    totalScore: 108,
    breakdown: "志願序 36 分 · 多元學習 36 分 · 國中教育會考 36 分",
    officialYear: "115 / 116 學年度",
  },
  {
    code: "hualien",
    districtName: "花蓮區",
    committeeName: "花蓮區高級中等學校免試入學委員會",
    sourceUrl: "https://shs.k12ea.gov.tw/site/adapt-k12ea",
    regulationName: "花蓮區高級中等學校免試入學作業要點",
    totalScore: 100,
    breakdown: "志願序 30 分 · 多元學習 40 分 · 國中教育會考 30 分",
    officialYear: "115 / 116 學年度",
  },
  {
    code: "taitung",
    districtName: "臺東區",
    committeeName: "臺東區高級中等學校免試入學委員會",
    sourceUrl: "https://shs.k12ea.gov.tw/site/adapt-k12ea",
    regulationName: "臺東區高級中等學校免試入學作業要點",
    totalScore: 100,
    breakdown: "志願序 30 分 · 多元學習 40 分 · 國中教育會考 30 分",
    officialYear: "115 / 116 學年度",
  },
  {
    code: "penghu",
    districtName: "澎湖區",
    committeeName: "澎湖區高級中等學校免試入學委員會",
    sourceUrl: "https://shs.k12ea.gov.tw/site/adapt-k12ea",
    regulationName: "澎湖區高級中等學校免試入學作業要點",
    totalScore: 100,
    breakdown: "志願序 30 分 · 多元學習 40 分 · 國中教育會考 30 分",
    officialYear: "115 / 116 學年度",
  },
  {
    code: "kinmen",
    districtName: "金門區",
    committeeName: "金門區高級中等學校免試入學委員會",
    sourceUrl: "https://shs.k12ea.gov.tw/site/adapt-k12ea",
    regulationName: "金門區高級中等學校免試入學作業要點",
    totalScore: 100,
    breakdown: "志願序 30 分 · 多元學習 40 分 · 國中教育會考 30 分",
    officialYear: "115 / 116 學年度",
  },
];

export const NATIONAL_EXAM_AUTHORITY = {
  name: "國立臺灣師範大學心理與教育測驗研究發展中心（心測中心）",
  url: "https://cap.rcpet.edu.tw/",
  standard: "國中教育會考三等級四標示（A++ 至 C）與寫作測驗評分規準",
};

export const MINISTRY_EDUCATION_AUTHORITY = {
  name: "教育部國民及學前教育署（適性入學宣導平台）",
  url: "https://shs.k12ea.gov.tw/site/adapt-k12ea",
  standard: "高級中等學校多元入學招生辦法 · 15 就學區免試入學作業要點彙編",
};

export function ScoreRuleSources({
  currentDistrict,
  className = "",
}: {
  currentDistrict?: string;
  className?: string;
}) {
  const current = OFFICIAL_RULE_SOURCES.find((s) => s.code === currentDistrict) || OFFICIAL_RULE_SOURCES[0];

  return (
    <section aria-labelledby="rule-sources-heading" className={`mt-10 border-t border-slate-200/80 pt-8 ${className}`}>
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-6">
        <div>
          <h2 id="rule-sources-heading" className="text-lg font-bold text-slate-900">
            試算規則官方來源與法規依據
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold border border-emerald-200/60">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            官方資料已校核
          </span>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Active District Source Card */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-700 px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200/60">
              {current.districtName}採計規準
            </span>
            <a
              href={current.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-bold text-[#0071e3] hover:underline inline-flex items-center gap-0.5"
            >
              官方委員會 ↗
            </a>
          </div>

          <div>
            <h3 className="text-sm font-bold text-slate-900">{current.committeeName}</h3>
            <p className="mt-1 font-mono text-xs text-slate-500">{current.regulationName}</p>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>滿分 {current.totalScore} 分</span>
            <span className="text-slate-500">{current.breakdown}</span>
          </div>
        </div>

        {/* National Standard Authority Card */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-purple-700 px-2 py-0.5 rounded-md bg-purple-50 border border-purple-200/60">
              全國會考計分標準
            </span>
            <a
              href={NATIONAL_EXAM_AUTHORITY.url}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-bold text-[#0071e3] hover:underline inline-flex items-center gap-0.5"
            >
              心測中心官網 ↗
            </a>
          </div>

          <div>
            <h3 className="text-sm font-bold text-slate-900">{NATIONAL_EXAM_AUTHORITY.name}</h3>
            <p className="mt-1 font-mono text-xs text-slate-500">{NATIONAL_EXAM_AUTHORITY.standard}</p>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>母法依據</span>
            <a
              href={MINISTRY_EDUCATION_AUTHORITY.url}
              target="_blank"
              rel="noreferrer"
              className="text-[#0071e3] hover:underline"
            >
              教育部適性入學宣導平台 ↗
            </a>
          </div>
        </div>
      </div>

      {/* 15 Districts Accordion / Directory Grid */}
      <details className="group mt-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
        <summary className="flex cursor-pointer items-center justify-between text-xs font-bold text-slate-700 select-none list-none">
          <span>查看全臺 15 就學區官方委員會來源與法規依據（共 15 區）</span>
          <span className="rounded-lg border border-slate-200 px-2 py-0.5 text-[11px] text-slate-500 group-open:rotate-180 transition-transform">
            展開 ▾
          </span>
        </summary>

        <div className="mt-4 pt-4 border-t border-slate-100 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {OFFICIAL_RULE_SOURCES.map((item) => (
            <div
              key={item.code}
              className={`p-3 rounded-xl border text-xs ${
                item.code === current.code
                  ? "border-blue-300 bg-blue-50/40"
                  : "border-slate-100 bg-slate-50/50 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between font-bold">
                <span className="text-slate-900">{item.districtName}</span>
                <a
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#0071e3] hover:underline"
                >
                  官方入口 ↗
                </a>
              </div>
              <p className="mt-1 text-[11px] text-slate-500 leading-snug">{item.committeeName}</p>
              <div className="mt-2 flex items-center justify-between text-[11px] text-slate-600">
                <span>滿分 {item.totalScore} 分</span>
                <span className="text-slate-400">{item.officialYear}</span>
              </div>
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}
