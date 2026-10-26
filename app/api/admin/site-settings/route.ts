import { requireAdmin } from "../../../admin/auth";
import { upsertSiteSetting, listSiteSettings } from "../../../../db/admin-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
  } catch {
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  try {
    const all = await listSiteSettings();
    const settings: Record<string, string> = {};
    for (const item of all) {
      settings[item.key] = item.value;
    }
    return Response.json({ ok: true, settings });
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
    const body = (await request.json()) as { key?: string; value?: string };
    const { key, value } = body;
    if (!key || typeof value !== "string") {
      return Response.json({ ok: false, error: "invalid_payload" }, { status: 400 });
    }

    // Persist to Cloudflare D1 site_settings
    await upsertSiteSetting(
      key,
      value,
      admin.user.displayName || admin.user.lineUserId || "admin"
    );

    return Response.json({ ok: true, key, value });
  } catch (err) {
    return Response.json(
      { ok: false, error: err instanceof Error ? err.message : "failed" },
      { status: 500 }
    );
  }
}
