/**
 * Admin Email OTP generation, hashing, and delivery service.
 * Enforces strict destination isolation: admin OTPs can ONLY be delivered to hsuray420@gmail.com.
 */

import { DEFAULT_SENDER_NAME, DEFAULT_SENDER_EMAIL, sendSystemEmail, type SendEmailResult } from "./email-service.ts";

export const ADMIN_TARGET_EMAIL = "hsuray420@gmail.com";
export const ADMIN_SENDER_NAME = DEFAULT_SENDER_NAME; // "全國國中升學資訊網"
export const ADMIN_SENDER_EMAIL = DEFAULT_SENDER_EMAIL; // "info@jshs.cc"
export const OTP_VALIDITY_SECONDS = 300; // 5 minutes
export const MAX_VERIFY_ATTEMPTS = 3;

export { type SendEmailResult };

/**
 * Generate a cryptographically secure 6-digit OTP code.
 */
export function generateOtpCode(): string {
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  const code = (array[0] % 900000) + 100000;
  return code.toString();
}

/**
 * Hash the OTP code with a salt using HMAC-SHA256 for secure state verification.
 */
export async function hashOtpCode(code: string, secret: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const data = new TextEncoder().encode(`${salt}:${code.trim()}`);
  const signature = await crypto.subtle.sign("HMAC", key, data);
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Send the admin OTP verification email.
 * SECURITY ENFORCEMENT: The recipient is permanently locked to ADMIN_TARGET_EMAIL (hsuray420@gmail.com).
 * Any external parameter attempting to override the recipient will be discarded.
 */
export async function sendAdminOtpEmail({
  code,
  ipAddress,
}: {
  to?: string;
  code: string;
  ipAddress?: string;
}): Promise<SendEmailResult> {
  // Hardcoded recipient isolation: NEVER route admin OTPs to any address other than ADMIN_TARGET_EMAIL
  const recipient = ADMIN_TARGET_EMAIL;

  const subject = "【全國國中升學資訊網】後台管理員登入驗證碼";
  const htmlBody = `
    <div style="max-width: 560px; margin: 0 auto; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 32px; color: #1e293b;">
      <div style="border-bottom: 2px solid #f1f5f9; padding-bottom: 16px; margin-bottom: 24px;">
        <span style="font-size: 13px; font-weight: 700; color: #0284c7; letter-spacing: 0.05em; text-transform: uppercase;">全國國中升學資訊網 · 管理安全中心</span>
        <h1 style="font-size: 22px; margin: 8px 0 0 0; color: #0f172a;">管理員登入驗證碼</h1>
      </div>
      <p style="font-size: 15px; line-height: 1.6; color: #334155;">
        你好，系統偵測到管理員後台的登入請求（已通過 LINE 身分識別）。
      </p>
      <div style="background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 12px; padding: 24px; text-align: center; margin: 24px 0;">
        <div style="font-size: 13px; color: #64748b; margin-bottom: 8px;">一次性驗證碼（5 分鐘內有效）</div>
        <div style="font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #0f172a; font-family: monospace;">${code}</div>
      </div>
      <p style="font-size: 13px; line-height: 1.6; color: #64748b;">
        • 此驗證碼僅供本次登入管理後台使用。<br />
        • 若非本人操作，請勿將驗證碼提供給任何人，並立即檢查 LINE 帳號安全。<br />
        ${ipAddress ? `• 請求來源 IP：${ipAddress}<br />` : ""}
        • 寄送時間：${new Date().toLocaleString("zh-TW", { timeZone: "Asia/Taipei" })}
      </p>
      <div style="border-top: 1px solid #f1f5f9; margin-top: 24px; padding-top: 16px; font-size: 12px; color: #94a3b8; text-align: center;">
        全國國中升學資訊網 · 系統安全守護
      </div>
    </div>
  `;

  const textBody = `【全國國中升學資訊網】後台管理員登入驗證碼：${code}。\n此驗證碼在 5 分鐘內有效，切勿將驗證碼提供給他人。`;

  return sendSystemEmail({
    to: recipient,
    subject,
    html: htmlBody,
    text: textBody,
    fromName: ADMIN_SENDER_NAME,
    fromEmail: ADMIN_SENDER_EMAIL,
  });
}
