import { getEffectiveRegionStatuses } from "@/db/admin-store";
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

    // 2. Authoritative live records from Cloudflare D1 site_settings
    const d1Overrides = await getEffectiveRegionStatuses();
    for (const [id, status] of Object.entries(d1Overrides)) {
      statuses[id] = status;
    }

    return Response.json({
      ok: true,
      source: "cloudflare_d1",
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
