import { requireAdmin } from "../../../admin/auth";
import { upsertSiteSetting, listSiteSettings } from "../../../../db/admin-store";
import fs from "node:fs";
import path from "node:path";

export const dynamic = "force-dynamic";

const VALID_REGION_IDS = new Set([
  "tp",
  "taoyuan-lienchiang",
  "hsinchu-miaoli",
  "ct",
  "kaohsiung",
  "changhua",
  "yunlin",
  "chiayi",
  "tainan",
  "pingtung",
  "ilan",
  "hualien",
  "taitung",
  "penghu",
  "kinmen",
]);

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  try {
    const settings = await listSiteSettings();
    const statuses: Record<string, "available" | "verifying"> = {};
    for (const setting of settings) {
      if (setting.key.startsWith("region_status_")) {
        const id = setting.key.replace("region_status_", "");
        if (setting.value === "available" || setting.value === "verifying") {
          statuses[id] = setting.value;
        }
      }
    }
    return Response.json({ ok: true, statuses });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "failed" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      regionId?: string;
      status?: "available" | "verifying";
    };
    const { regionId, status } = body;

    if (!regionId || !VALID_REGION_IDS.has(regionId)) {
      return Response.json({ ok: false, error: "invalid_region_id" }, { status: 400 });
    }

    if (status !== "available" && status !== "verifying") {
      return Response.json({ ok: false, error: "invalid_status" }, { status: 400 });
    }

    // Persist override to D1 site_settings
    await upsertSiteSetting(
      `region_status_${regionId}`,
      status,
      admin.user.displayName || admin.user.lineUserId || "admin"
    );

    // If local filesystem is accessible, also update content/schools/region-registry.json
    try {
      if (typeof process !== "undefined" && process.cwd) {
        const regPath = path.join(process.cwd(), "content/schools/region-registry.json");
        if (fs.existsSync(regPath)) {
          const content = JSON.parse(fs.readFileSync(regPath, "utf8"));
          const target = content.regions?.find((r: { id: string }) => r.id === regionId);
          if (target) {
            target.schoolDataStatus = status;
            target.calculatorStatus = status;
            fs.writeFileSync(regPath, JSON.stringify(content, null, 2) + "\n");
          }
        }
      }
    } catch {
      // In serverless worker environment filesystem might be read-only
    }

    return Response.json({
      ok: true,
      regionId,
      status,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "internal_error" },
      { status: 500 }
    );
  }
}
