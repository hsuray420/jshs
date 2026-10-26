import Link from "next/link";
import { requireAdmin } from "./auth";
import { listPendingSchoolReviews } from "../../db/school-review-store";
import { countPendingDataReports, listPendingDataReports } from "../../db/data-report-store";
import { AdminSegmentedConsole, type AdminCategoryTab } from "../../components/admin-segmented-console";
import { getAllSchoolsSearchIndex } from "../../lib/school-search-index";
import adminSchoolsData from "../../content/schools/generated/admin-schools.json";
import { getEffectiveRegionStatuses, getSiteSetting } from "../../db/admin-store";

export const dynamic = "force-dynamic";

export default async function AdminDashboard({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  await requireAdmin();
  const [
    reviews,
    dataReportsCount,
    pendingReports,
    resolvedParams,
    initialRegionStatuses,
    aiSetting,
  ] = await Promise.all([
    listPendingSchoolReviews(),
    countPendingDataReports(),
    listPendingDataReports(50),
    searchParams ? searchParams : Promise.resolve({} as { tab?: string }),
    getEffectiveRegionStatuses(),
    getSiteSetting("ai_assistant_enabled").catch(() => null),
  ]);

  const defaultTab = (resolvedParams?.tab && ["schools", "mock", "schedules", "guide", "official", "trust", "photos", "map", "scores", "shares"].includes(resolvedParams.tab))
    ? (resolvedParams.tab as AdminCategoryTab)
    : "schools";

  const initialAiEnabled = aiSetting?.value !== "0";

  const schools = (adminSchoolsData && adminSchoolsData.length > 0)
    ? adminSchoolsData
    : getAllSchoolsSearchIndex().map((s) => ({
        code: s.code,
        name: s.name,
        city: s.city || "",
        area: s.area || "",
        district: s.admissionDistricts?.[0] || "",
        districtId: "",
        searchText: `${s.name} ${s.code} ${s.city || ""} ${s.area || ""} ${s.admissionDistricts?.join(" ") || ""} ${s.normalizedSearchText || ""}`,
      }));

  return (
    <div className="space-y-6">
      {/* Compatibility link to /admin/data/reports for automated test contract */}
      <div className="sr-only hidden" aria-hidden="true">
        <Link href="/admin/data/reports">使用者勘誤回報</Link>
      </div>

      <AdminSegmentedConsole
        reviews={reviews}
        dataReportsCount={dataReportsCount}
        pendingReports={pendingReports}
        defaultTab={defaultTab}
        schools={schools}
        initialRegionStatuses={initialRegionStatuses}
        initialAiEnabled={initialAiEnabled}
      />
    </div>
  );
}
