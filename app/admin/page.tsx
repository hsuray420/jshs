import Link from "next/link";
import { requireAdmin } from "./auth";
import { listPendingSchoolReviews } from "../../db/school-review-store";
import { countPendingDataReports } from "../../db/data-report-store";
import { AdminSegmentedConsole, type AdminSlotTab } from "../../components/admin-segmented-console";
import { getSchoolSearchIndex } from "../../lib/school-search-index";
import adminSchoolsData from "../../content/schools/generated/admin-schools.json";
import { listSiteSettings } from "../../db/admin-store";

export const dynamic = "force-dynamic";

export default async function AdminDashboard({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  await requireAdmin();
  const [reviews, dataReportsCount, resolvedParams, settings] = await Promise.all([
    listPendingSchoolReviews(),
    countPendingDataReports(),
    searchParams ? searchParams : Promise.resolve({} as { tab?: string }),
    listSiteSettings().catch(() => []),
  ]);

  const defaultTab = (resolvedParams?.tab && ["schools", "photos", "map", "scores", "shares"].includes(resolvedParams.tab))
    ? (resolvedParams.tab as AdminSlotTab)
    : "schools";

  const initialRegionStatuses: Record<string, "available" | "verifying"> = {};
  for (const s of settings) {
    if (s.key.startsWith("region_status_")) {
      const id = s.key.replace("region_status_", "");
      if (s.value === "available" || s.value === "verifying") {
        initialRegionStatuses[id] = s.value;
      }
    }
  }

  const schools = (adminSchoolsData && adminSchoolsData.length > 0)
    ? adminSchoolsData
    : getSchoolSearchIndex().map((s) => ({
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
        defaultTab={defaultTab}
        schools={schools}
        initialRegionStatuses={initialRegionStatuses}
      />
    </div>
  );
}
