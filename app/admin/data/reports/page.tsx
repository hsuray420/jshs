import Link from "next/link";
import { requireAdmin } from "../../auth";
import { countPendingDataReports, listPendingDataReports } from "../../../../db/data-report-store";
import { AdminDataReportsClient } from "../../../../components/admin-data-reports-client";

export const dynamic = "force-dynamic";

export default async function AdminDataReportsPage() {
  await requireAdmin();
  const [reports, count] = await Promise.all([
    listPendingDataReports(100),
    countPendingDataReports(),
  ]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href="/admin?tab=trust"
              className="text-xs font-semibold text-slate-500 hover:text-[#0071e3] transition flex items-center gap-1"
            >
              ← 返回資料中控台
            </Link>
            <span className="text-slate-300">/</span>
            <span className="text-xs font-bold text-slate-700">使用者資料勘誤回報</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-2 m-0 flex items-center gap-2.5">
            <span>🚨 使用者資料勘誤回報審核</span>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold border border-amber-300">
              待審核 {count} 筆
            </span>
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm mt-1 mb-0">
            前台使用者在「資料與信任」或各頁面回報的錯誤內容，核對後可直接標記為已接受、已修正或不採用。
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/admin?tab=trust"
            className="px-4 py-2 rounded-full text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 transition shadow-2xs"
          >
            ← 回到中控台
          </Link>
        </div>
      </div>

      {/* Reports List Client Component */}
      <AdminDataReportsClient initialReports={reports} />
    </div>
  );
}
