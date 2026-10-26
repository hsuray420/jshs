import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SiteFooter } from "../../../components/site-footer";
import { SiteHeader } from "../../../components/site-header";
import { getAdminChallenge, getAdminTotpConfig } from "../../../lib/admin-2fa";
import { buildOtpauthUri } from "../../../lib/totp";

export const metadata: Metadata = {
  title: "雙重身分核驗｜全國國中升學資訊網",
};

export default async function AdminVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; status?: string }>;
}) {
  const challenge = await getAdminChallenge();
  if (!challenge) {
    redirect("/admin/login?error=session_expired");
  }

  const params = await searchParams;
  const error = params.error;
  const status = params.status;

  const totpConfig = await getAdminTotpConfig();
  const maskedEmail = maskEmail(challenge.email);
  const otpUri = buildOtpauthUri({
    accountName: challenge.email,
    issuer: "全國國中升學資訊網",
    secret: totpConfig.secret,
  });

  return (
    <main className="min-h-screen jshs-page-shell">
      <SiteHeader activeHref="/account" />
      <section className="jshs-hero-section">
        <div className="mx-auto grid w-[min(1160px,calc(100%-32px))] gap-8 py-12 md:grid-cols-[1.05fr_.95fr] md:items-center md:py-20">
          <div>
            <p className="jshs-eyebrow">全國國中升學資訊網 · 安全多因子驗證</p>
            <h1 className="mt-3 max-w-3xl">多層防護，確認管理者本人操作。</h1>
            <p className="mt-5 max-w-2xl text-base leading-8 jshs-muted-copy">
              為確保全國升學資料與全體推播訊息的最高安全性，後台登入需依序通過「Cloudflare 邊界防護」、「LINE 身分確認」、「管理員信箱一次性驗證碼」與「Google 驗證應用程式」。
            </p>

            <div className="mt-6 space-y-3">
              <div className="jshs-surface-card flex items-center gap-3 p-4 border-l-4 border-emerald-500">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">✓</span>
                <div>
                  <strong className="block text-sm text-[var(--jshs-primary)]">第 1 & 2 道防線：邊界與 LINE 身分</strong>
                  <span className="text-xs text-slate-500">已確認為管理員：{challenge.displayName}</span>
                </div>
              </div>

              <div className="jshs-surface-card flex items-center gap-3 p-4 border-l-4 border-amber-500">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-800">2</span>
                <div>
                  <strong className="block text-sm text-[var(--jshs-primary)]">第 3 道防線：專用信箱 OTP</strong>
                  <span className="text-xs text-slate-500">驗證信已寄送至 {maskedEmail}（5 分鐘內有效）</span>
                </div>
              </div>

              <div className="jshs-surface-card flex items-center gap-3 p-4 border-l-4 border-indigo-500">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-800">3</span>
                <div>
                  <strong className="block text-sm text-[var(--jshs-primary)]">第 4 道防線：Google Authenticator</strong>
                  <span className="text-xs text-slate-500">請開啟手機 Google 驗證器，輸入即時 6 位數動態碼</span>
                </div>
              </div>
            </div>
          </div>

          <section className="jshs-surface-card p-6 shadow-xl shadow-slate-200/50 md:p-8" aria-labelledby="verify-title">
            <p className="jshs-eyebrow">身分核驗關卡</p>
            <h2 id="verify-title" className="mt-2 text-2xl font-bold">請輸入驗證碼</h2>
            <p className="mt-2 text-sm leading-6 jshs-muted-copy">
              請輸入寄往 {maskedEmail} 的信件驗證碼，以及 Google 驗證器內的動態碼。
            </p>

            {error ? (
              <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-bold text-rose-900" role="alert">
                {getErrorMessage(error)}
              </p>
            ) : null}

            {status === "email_resent" ? (
              <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-bold text-emerald-900" role="status">
                驗證碼已重新寄出，請檢查 {maskedEmail} 收件匣或垃圾郵件匣。
              </p>
            ) : null}

            {!totpConfig.confirmed ? (
              <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm font-bold text-amber-900">首次設定 Google Authenticator</p>
                <p className="mt-1 text-xs text-amber-800 leading-relaxed">
                  請開啟手機 Google Authenticator App ➜ 點右下角「＋」➜ 選擇「輸入設定金鑰」：
                </p>
                <div className="mt-2 rounded-lg bg-white p-3 font-mono text-sm font-bold tracking-wider text-slate-900 select-all border border-amber-200">
                  {totpConfig.secret}
                </div>
                <p className="mt-1 text-[11px] text-amber-700">
                  帳戶名稱可填寫：全國國中升學資訊網管理員，金鑰類型選擇「基於時間」。首次通過後將自動綁定此密鑰。
                </p>
              </div>
            ) : null}

            <form className="mt-6 space-y-4" action="/api/admin/verify" method="POST">
              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1" htmlFor="email_code">
                  1. 信件驗證碼（6 位數字）
                </label>
                <input
                  id="email_code"
                  name="email_code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  placeholder="例如：123456"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-lg font-mono tracking-widest text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
                />
              </div>

              <div>
                <label className="block text-sm font-bold text-slate-800 mb-1" htmlFor="totp_code">
                  2. Google 驗證器動態碼（6 位數字）
                </label>
                <input
                  id="totp_code"
                  name="totp_code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  placeholder="例如：654321"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-lg font-mono tracking-widest text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-200"
                />
              </div>

              <button
                type="submit"
                className="mt-6 inline-flex w-full items-center justify-center px-5 py-4 text-base font-bold jshs-button-primary cursor-pointer"
              >
                驗證並進入後台
              </button>
            </form>

            <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-500">
              <form action="/api/admin/verify/resend" method="POST">
                <button type="submit" className="text-[var(--jshs-primary)] font-bold hover:underline cursor-pointer">
                  沒收到信？重新發送 Email 驗證碼
                </button>
              </form>
              <Link className="font-bold text-slate-600 hover:underline" href="/admin/login">
                取消返回
              </Link>
            </div>
          </section>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}

function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  if (!name || !domain) return email;
  if (name.length <= 2) return `${name[0]}*@${domain}`;
  return `${name[0]}***${name[name.length - 1]}@${domain}`;
}

function getErrorMessage(error: string) {
  if (error === "invalid_email_code") return "電子郵件驗證碼錯誤，請確認最新郵件或重新寄送。";
  if (error === "invalid_totp_code") return "Google Authenticator 驗證碼錯誤或已過期，請重新對照手機動態碼。";
  if (error === "missing_fields") return "請完整填寫信件驗證碼與 Google 驗證碼。";
  if (error === "max_attempts") return "輸入錯誤次數過多，本次身分驗證已失效，請重新由 LINE 發起登入。";
  if (error === "expired") return "驗證作業已逾時（超過 5 分鐘），請重新發起登入。";
  if (error === "resend_failed") return "重新發送驗證信失敗，請稍後再試。";
  return "驗證未通過，請重新確認後重試。";
}
