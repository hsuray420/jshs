import { listSiteSettings } from "@/db/admin-store";
import registry from "@/content/schools/region-registry.json";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const statuses: Record<string, "available" | "verifying"> = {};

    // 1. Defaults from region-registry.json
    for (const r of registry.regions) {
      if (r.schoolDataStatus === "available" || r.schoolDataStatus === "verifying") {
        statuses[r.id] = r.schoolDataStatus as "available" | "verifying";
      }
    }

    // 2. Dynamic overrides from D1 site_settings
    try {
      const settings = await listSiteSettings();
      for (const s of settings) {
        if (s.key.startsWith("region_status_")) {
          const id = s.key.replace("region_status_", "");
          if (s.value === "available" || s.value === "verifying") {
            statuses[id] = s.value;
          }
        }
      }
    } catch {
      // If D1 query is unavailable (e.g. static build or isolated test), use defaults
    }

    return Response.json({
      ok: true,
      statuses,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "failed" },
      { status: 500 }
    );
  }
}
