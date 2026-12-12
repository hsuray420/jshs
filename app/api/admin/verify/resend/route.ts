import { resendAdminOtpEmail } from "@/lib/admin-2fa";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const url = new URL(request.url);
  const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || undefined;
  const result = await resendAdminOtpEmail(ip);

  const acceptsJson =
    request.headers.get("accept")?.includes("application/json") ||
    request.headers.get("content-type")?.includes("application/json");

  if (acceptsJson) {
    if (!result.ok) {
      return Response.json(
        { ok: false, error: result.error || "resend_failed", message: "重新發送驗證碼失敗，請稍後再試" },
        { status: 400 },
      );
    }
    return Response.json({ ok: true, message: "驗證碼已重新寄出，請檢查收件匣或垃圾郵件" });
  }

  if (!result.ok) {
    return Response.redirect(new URL("/admin/verify?error=resend_failed", url.origin), 303);
  }

  return Response.redirect(new URL("/admin/verify?status=email_resent", url.origin), 303);
}
