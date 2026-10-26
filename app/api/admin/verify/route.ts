import { createAdminSessionCookie } from "@/app/admin/auth";
import { verifyAdmin2FA } from "@/lib/admin-2fa";
import { notifyLineAdmins } from "@/lib/line";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const url = new URL(request.url);
  const formData = await request.formData();
  const emailCode = String(formData.get("email_code") || "").trim();
  const totpCode = String(formData.get("totp_code") || "").trim();

  if (!emailCode || !totpCode) {
    return Response.redirect(new URL("/admin/verify?error=missing_fields", url.origin), 303);
  }

  const result = await verifyAdmin2FA({ emailCode, totpCode });

  if (!result.success) {
    return Response.redirect(new URL(`/admin/verify?error=${result.reason}`, url.origin), 303);
  }

  // Verification passed! Issue the full admin session cookie
  await createAdminSessionCookie(result.session);

  // Send admin notification
  await notifyLineAdmins(
    [
      "【後台多因子驗證通過】管理員已登入",
      `帳號：${result.session.displayName}`,
      `權限：${result.session.role}`,
      `時間：${new Date().toLocaleString("zh-TW", { timeZone: "Asia/Taipei" })}`,
      `驗證：Cloudflare + LINE + Email OTP + Google Authenticator`,
    ].join("\n"),
    result.session.lineUserId,
  ).catch((err) => console.error("Line admin notify failed:", err));

  return Response.redirect(new URL("/admin", url.origin), 303);
}
