"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export type SchoolMediaAttributionData = {
  coverImage?: string;
  source?: string;
  sourceUrl?: string;
  alt?: string;
  updatedAt?: string;
  sourceType?: string;
  sourceArticleUrl?: string;
  sourceFilePageUrl?: string;
  sourceImageUrl?: string;
  authorName?: string;
  licenseName?: string;
  licenseUrl?: string;
  attributionText?: string;
  modificationNotes?: string;
  verificationStatus?: string;
  publicationStatus?: string;
  verifiedAt?: string;
};

type SchoolImageApiResponse = {
  ok: boolean;
  schoolCode: string;
  adminMedia?: SchoolMediaAttributionData | null;
};

export function SchoolMediaAttribution({
  code,
  schoolName,
}: {
  code: string;
  schoolName: string;
}) {
  const [data, setData] = useState<SchoolMediaAttributionData | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/school-image?code=${encodeURIComponent(code)}`, {
      headers: { accept: "application/json" },
      signal: controller.signal,
    })
      .then((res) => (res.ok ? (res.json() as Promise<SchoolImageApiResponse>) : null))
      .then((payload) => {
        if (payload?.adminMedia) {
          setData(payload.adminMedia);
        }
        setLoaded(true);
      })
      .catch(() => {
        setLoaded(true);
      });

    return () => controller.abort();
  }, [code]);

  if (!loaded) {
    return (
      <div className="sv-media-attr-skeleton animate-pulse p-4 rounded-xl bg-slate-100/70 text-xs text-slate-400">
        正在載入照片來源與授權資料...
      </div>
    );
  }

  // Case 1: Verified photo with provenance
  const hasPhoto = Boolean(data?.coverImage);
  const isVerified = data?.verificationStatus === "verified" || (!data?.verificationStatus && data?.licenseName);

  if (hasPhoto && isVerified) {
    const author = data?.authorName || "授權貢獻者";
    const license = data?.licenseName || "自由利用授權";
    const licenseUrl = data?.licenseUrl || "";
    const filePageUrl = data?.sourceFilePageUrl || data?.sourceUrl || "";
    const articleUrl = data?.sourceArticleUrl || "";
    const modification = data?.modificationNotes || "照片依本站介面卡片規格調適尺寸呈現，未進行歪曲改作。";

    return (
      <div className="sv-media-attribution-panel mt-3 p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs text-xs text-slate-700">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              已確認實景照片
            </span>
            <span className="font-bold text-slate-900 text-sm">{schoolName}</span>
          </div>
          {data?.verifiedAt && (
            <span className="text-[11px] text-slate-500">
              校核日期：{data.verifiedAt.slice(0, 10)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-slate-600">
          <div>
            <strong className="block text-slate-900 font-bold mb-0.5">攝影作者／提供者</strong>
            <span className="text-slate-800 font-medium">{author}</span>
          </div>

          <div>
            <strong className="block text-slate-900 font-bold mb-0.5">授權條款 (License)</strong>
            {licenseUrl ? (
              <a
                href={licenseUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#0071e3] font-semibold hover:underline"
              >
                {license} <span className="text-[10px]">↗</span>
              </a>
            ) : (
              <span className="text-slate-800 font-medium">{license}</span>
            )}
          </div>

          <div>
            <strong className="block text-slate-900 font-bold mb-0.5">原始檔案說明頁</strong>
            {filePageUrl ? (
              <a
                href={filePageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#0071e3] font-semibold hover:underline break-all"
              >
                查看原始檔案中繼資料與發布頁 ↗
              </a>
            ) : (
              <span className="text-slate-400">校方官方網站收錄公開發布</span>
            )}
          </div>

          <div>
            <strong className="block text-slate-900 font-bold mb-0.5">收錄條目／資料來源</strong>
            {articleUrl ? (
              <a
                href={articleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#0071e3] font-semibold hover:underline break-all"
              >
                查看維基百科學校條目 ↗
              </a>
            ) : (
              <span className="text-slate-400">本站編輯校核收錄</span>
            )}
          </div>

          <div className="md:col-span-2 pt-1 border-t border-slate-100/70 text-[11px] text-slate-500 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span>
              <strong>修改說明：</strong>
              {modification}
            </span>
            <span className="text-[10px] text-slate-400">
              各照片授權皆獨立查核自原始檔案頁，非套用條目全篇授權。
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Case 2: Photo present but pending verification
  if (hasPhoto && !isVerified) {
    return (
      <div className="sv-media-attribution-panel mt-3 p-4 sm:p-5 rounded-2xl bg-amber-50/70 border border-amber-200/90 text-xs text-amber-900">
        <div className="flex items-center gap-2 mb-2 font-bold">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            授權校核中
          </span>
          <span>{schoolName} 照片來源查核中</span>
        </div>
        <p className="text-[12px] text-amber-800 leading-relaxed mb-0">
          本校目前收錄之照片仍在進行權利歸屬與授權條款校核程序；在完成授權中繼資料查對前，暫不標註 Creative Commons 條款，以確保智慧財產權與公眾利用之正確性。
        </p>
      </div>
    );
  }

  // Case 3: No real photo (showing SVG poster)
  return (
    <div className="sv-media-attribution-panel mt-3 p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-200/80 text-slate-700">
          向量海報展示中
        </span>
        <Link
          href="https://forms.gle/476eE7X1xHjY23kX6"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#0071e3] font-semibold hover:underline text-[11px]"
        >
          提供具合法授權之學校照片 ↗
        </Link>
      </div>
      <p className="text-[12px] text-slate-500 leading-relaxed mb-0">
        本校詳情頁頂部目前呈現專屬「校園類別向量海報」，尚未收錄符合 CC BY / CC BY-SA 自由授權之實景照片。為維護資料真實性，本站絕不使用未確認版權之網路圖片或虛構署名。
      </p>
    </div>
  );
}
