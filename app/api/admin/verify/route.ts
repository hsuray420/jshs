import { createAdminSessionCookie } from "@/app/admin/auth";
import { verifyAdmin2FA, verifyAdminEmailOtp, verifyAdminTotp } from "@/lib/admin-2fa";
import { notifyLineAdmins } from "@/lib/line";

export const dynamic = "force-dynamic";

function getErrorMessage(error: string) {
  if (error === "invalid_email_code") return "電子郵件驗證碼錯誤，請確認最新郵件或重新寄送。";
  if (error === "invalid_totp_code") return "Google Authenticator 驗證碼錯誤或已過期，請重新對照手機動態碼。";
  if (error === "missing_fields") return "請輸入完整的 6 位數驗證碼。";
  if (error === "max_attempts") return "輸入錯誤次數過多，本次身分驗證已失效，請重新發起登入。";
  if (error === "expired") return "驗證作業已逾時（超過 5 分鐘），請重新發起登入。";
  if (error === "email_not_verified") return "尚未通過信件驗證，請先完成步驟 1。";
  if (error === "no_challenge") return "驗證工作階段已失效或過期，請重新登入。";
  return "驗證未通過，請重新確認後重試。";
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const contentType = request.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    try {
      const body = (await request.json()) as Record<string, unknown>;
      const step = body.step;

      // Step 1: Verify Email OTP only
      if (step === 1 || step === "email") {
        const emailCode = String(body.emailCode || body.email_code || "").trim();
        if (!emailCode || emailCode.length < 6) {
          return Response.json(
            { success: false, reason: "missing_fields", message: "請輸入 6 位數信件驗證碼" },
            { status: 400 },
          );
        }

        const result = await verifyAdminEmailOtp({ emailCode });
        if (!result.success) {
          return Response.json(
            {
              success: false,
              reason: result.reason,
              message: getErrorMessage(result.reason),
              attempts: result.attempts,
            },
            { status: 400 },
          );
        }

        return Response.json({ success: true, message: "信件驗證碼核驗成功！" });
      }

      // Step 2: Verify Google Authenticator TOTP only
      if (step === 2 || step === "totp") {
        const totpCode = String(body.totpCode || body.totp_code || "").trim();
        if (!totpCode || totpCode.length < 6) {
          return Response.json(
            { success: false, reason: "missing_fields", message: "請輸入 6 位數 Google 驗證碼" },
            { status: 400 },
          );
        }

        const result = await verifyAdminTotp({ totpCode });
        if (!result.success) {
          return Response.json(
            {
              success: false,
              reason: result.reason,
              message: getErrorMessage(result.reason),
              attempts: result.attempts,
            },
            { status: 400 },
          );
        }

        await createAdminSessionCookie(result.session);
        await notifyLineAdmins(
          [
            "【後台多因子驗證通過】管理員已登入",
            `帳號：${result.session.displayName}`,
            `權限：${result.session.role}`,
            `時間：${new Date().toLocaleString("zh-TW", { timeZone: "Asia/Taipei" })}`,
            `驗證：Cloudflare + LINE + Email OTP + Google Authenticator (分段核驗)`,
          ].join("\n"),
          result.session.lineUserId,
        ).catch((err) => console.error("Line admin notify failed:", err));

        return Response.json({ success: true, redirect: "/admin" });
      }

      // Fallback combined JSON
      const emailCode = String(body.emailCode || body.email_code || "").trim();
      const totpCode = String(body.totpCode || body.totp_code || "").trim();

      if (!emailCode || !totpCode) {
        return Response.json(
          { success: false, reason: "missing_fields", message: "請完整填寫信件驗證碼與 Google 驗證碼" },
          { status: 400 },
        );
      }

      const result = await verifyAdmin2FA({ emailCode, totpCode });
      if (!result.success) {
        return Response.json(
          { success: false, reason: result.reason, message: getErrorMessage(result.reason) },
          { status: 400 },
        );
      }

      await createAdminSessionCookie(result.session);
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

      return Response.json({ success: true, redirect: "/admin" });
    } catch {
      return Response.json(
        { success: false, reason: "invalid_request", message: "請求格式錯誤" },
        { status: 400 },
      );
    }
  }

  // Traditional FormData fallback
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
