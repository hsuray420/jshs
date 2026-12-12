import schoolsCsv from "../../../public/data/schools.csv?raw";
import { getAdminSession } from "../../admin/auth";

export const dynamic = "force-dynamic";

/**
 * Compatibility download endpoint. The CSV is a generated aggregate view of
 * enabled regional CSV sources, never a manually maintained master file.
 * Restricted to authenticated administrators only.
 */
export async function GET() {
  const admin = await getAdminSession();
  if (!admin) {
    return new Response("Not Found", { status: 404 });
  }

  return new Response(schoolsCsv, {
    headers: {
      "cache-control": "private, no-store",
      "content-disposition": "inline; filename=schools.csv",
      "content-type": "text/csv; charset=utf-8",
      "x-jshs-school-source": "regional_csv",
    },
  });
}
