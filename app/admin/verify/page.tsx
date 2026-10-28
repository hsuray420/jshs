import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminTwoFactorFlow } from "../../../components/admin-two-factor-flow";
import { SiteFooter } from "../../../components/site-footer";
import { SiteHeader } from "../../../components/site-header";
import { getAdminChallenge, getAdminTotpConfig } from "../../../lib/admin-2fa";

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
                  <strong className="block text-sm text-[var(--jshs-primary)]">第 3 道防線：專用信箱 OTP（第一階段）</strong>
                  <span className="text-xs text-slate-500">驗證信已寄送至 {maskedEmail}（5 分鐘內有效）</span>
                </div>
              </div>

              <div className="jshs-surface-card flex items-center gap-3 p-4 border-l-4 border-indigo-500">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-800">3</span>
                <div>
                  <strong className="block text-sm text-[var(--jshs-primary)]">第 4 道防線：Google Authenticator（第二階段）</strong>
                  <span className="text-xs text-slate-500">信件核驗通過後，接著輸入手機 Google 驗證動態碼</span>
                </div>
              </div>
            </div>
          </div>

          <section className="jshs-surface-card p-6 shadow-xl shadow-slate-200/50 md:p-8" aria-labelledby="verify-title">
            <h2 id="verify-title" className="sr-only">身分核驗關卡</h2>
            <AdminTwoFactorFlow
              challenge={{
                displayName: challenge.displayName,
                email: challenge.email,
                maskedEmail,
              }}
              totpConfig={totpConfig}
              initialError={error}
              initialStatus={status}
            />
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
