"use client";

import { useState } from "react";
import Link from "next/link";
import type { DataReport, DataReportStatus } from "../db/data-report-store";

export function AdminDataReportsClient({
  initialReports,
}: {
  initialReports: readonly DataReport[];
}) {
  const [reports, setReports] = useState<DataReport[]>([...initialReports]);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const handleModerate = async (id: string, status: Exclude<DataReportStatus, "pending">) => {
    setLoadingId(id);
    setToast(null);

    const note = reviewNotes[id] || "";
    try {
      const form = new FormData();
      form.set("id", id);
      form.set("status", status);
      form.set("review_note", note);

      const res = await fetch("/api/admin/data-reports", {
        method: "POST",
        headers: { accept: "application/json" },
        body: form,
      });

      const data = (await res.json()) as { ok?: boolean; error?: string };

      if (res.ok && data.ok) {
        setReports((prev) => prev.filter((r) => r.id !== id));
        const statusLabel = status === "fixed" ? "已修正" : status === "accepted" ? "已接受" : "不採用";
        setToast({
          type: "success",
          message: `✓ 已將回報標記為「${statusLabel}」`,
        });
        setTimeout(() => setToast(null), 4000);
      } else {
        setToast({
          type: "error",
          message: `審核失敗：${data.error || "伺服器無回應"}`,
        });
      }
    } catch (err) {
      setToast({
        type: "error",
        message: `連線異常：${err instanceof Error ? err.message : "請重試"}`,
      });
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold flex items-center justify-between shadow-xs transition-all ${
            toast.type === "success"
              ? "bg-emerald-50 text-emerald-900 border border-emerald-200"
              : "bg-rose-50 text-rose-900 border border-rose-200"
          }`}
        >
          <span>{toast.message}</span>
          <button type="button" onClick={() => setToast(null)} className="text-slate-400 hover:text-slate-700 ml-2">
            ✕
          </button>
        </div>
      )}

      {/* Reports Listing */}
      {reports.length > 0 ? (
        <div className="space-y-4">
          {reports.map((report) => {
            const isLoading = loadingId === report.id;

            return (
              <div
                key={report.id}
                className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs space-y-4 transition hover:border-slate-300"
              >
                {/* Header line */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                      {report.category || "資料勘誤"}
                    </span>
                    {report.academic_year && (
                      <span className="text-xs text-slate-500 font-medium">
                        {report.academic_year} 學年度
                      </span>
                    )}
                    {report.dataset && (
                      <span className="text-xs text-slate-400 font-mono">
                        ({report.dataset})
                      </span>
                    )}
                    <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                      待審核
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span className="font-mono">{report.created_at.slice(0, 16).replace("T", " ")}</span>
                    {report.page_url && (
                      <a
                        href={report.page_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#0071e3] hover:underline flex items-center gap-0.5"
                      >
                        來源頁面 ↗
                      </a>
                    )}
                  </div>
                </div>

                {/* Values comparison */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                    <div className="text-slate-400 font-semibold text-[11px]">目前顯示內容：</div>
                    <div className="text-slate-700 font-mono break-all">
                      {report.current_value || "（未提供目前內容）"}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/60 space-y-1">
                    <div className="text-emerald-800 font-semibold text-[11px]">使用者建議修正：</div>
                    <div className="text-emerald-950 font-bold break-all">
                      {report.suggested_value}
                    </div>
                  </div>
                </div>

                {/* User note & contact */}
                {(report.note || report.source_url || report.contact) && (
                  <div className="text-xs bg-slate-50/60 p-3 rounded-xl border border-slate-100 space-y-1.5">
                    {report.note && (
                      <div>
                        <span className="font-semibold text-slate-700">回報說明：</span>
                        <span className="text-slate-600 ml-1">{report.note}</span>
                      </div>
                    )}
                    {report.source_url && (
                      <div>
                        <span className="font-semibold text-slate-700">參考佐證網址：</span>
                        <a
                          href={report.source_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#0071e3] hover:underline ml-1 break-all"
                        >
                          {report.source_url} ↗
                        </a>
                      </div>
                    )}
                    {report.contact && (
                      <div>
                        <span className="font-semibold text-slate-700">聯絡資訊：</span>
                        <span className="text-slate-500 font-mono ml-1">{report.contact}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Moderation actions bar */}
                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100">
                  <div className="flex-1 max-w-md">
                    <input
                      type="text"
                      placeholder="審核備註（選填，如：已核對簡章同步更新至 CSV）"
                      value={reviewNotes[report.id] || ""}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({ ...prev, [report.id]: e.target.value }))
                      }
                      className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-200 bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                    />
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleModerate(report.id, "fixed")}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition cursor-pointer disabled:opacity-50"
                    >
                      {isLoading ? "處理中..." : "✓ 標記為已修正"}
                    </button>

                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleModerate(report.id, "accepted")}
                      className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition cursor-pointer disabled:opacity-50"
                    >
                      ✓ 接受建議
                    </button>

                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleModerate(report.id, "rejected")}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition cursor-pointer disabled:opacity-50"
                    >
                      ✕ 不採用
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/90 p-12 text-center shadow-2xs space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-xl mx-auto">
            ✓
          </div>
          <h3 className="text-base font-bold text-slate-800 m-0">目前沒有待審核的使用者勘誤回報</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            所有使用者回報的資料皆已處理完成。當前台有新的勘誤送出時，將自動即時顯示在此。
          </p>
          <div className="pt-2">
            <Link
              href="/admin?tab=trust"
              className="inline-flex px-4 py-2 rounded-full text-xs font-bold text-[#0071e3] bg-blue-50 hover:bg-blue-100 transition"
            >
              ← 返回資料中控台
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
