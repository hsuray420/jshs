import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "../../../components/site-footer";
import { SiteHeader } from "../../../components/site-header";
import { hasLineLoginConfigured } from "../../../lib/line";

export const metadata: Metadata = {
  title: "後台安全登入｜全國國中升學資訊網",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; logged_out?: string; line_user_id?: string }>;
}) {
  const params = await searchParams;
  const error = params.error;
  const isLineReady = hasLineLoginConfigured();

  return (
    <main className="min-h-screen jshs-page-shell">
      <SiteHeader activeHref="/account" />
      <section className="jshs-hero-section">
        <div className="mx-auto grid w-[min(1160px,calc(100%-32px))] gap-8 py-12 md:grid-cols-[1.05fr_.95fr] md:items-center md:py-20">
          <div>
            <p className="jshs-eyebrow">JSHS Admin · LINE 管理員</p>
            <h1 className="mt-3 max-w-3xl">讓網站資料與通知，交給正確的人管理。</h1>
            <p className="mt-5 max-w-2xl text-base leading-8 jshs-muted-copy">
              後台守護全臺國中升學關鍵資料與即時推播。為杜絕帳號被盜風險，系統強制啟用四層縱深防禦：邊界攔截 ➔ LINE 授權 ➔ 信箱動態碼 ➔ Google 驗證器。
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              {[
                ["四層防禦", "邊界/LINE/Email/Google"],
                ["專屬信箱", "鎖定管理員安全信箱"],
                ["實體金鑰", "動態 TOTP 雙因子"],
              ].map(([title, detail]) => (
                <div key={title} className="jshs-surface-card p-4">
                  <strong className="block text-[var(--jshs-primary)]">{title}</strong>
                  <span className="mt-1 block text-xs leading-5 jshs-muted-copy">{detail}</span>
                </div>
              ))}
            </div>
          </div>
          <section className="jshs-surface-card p-6 shadow-xl shadow-slate-200/50 md:p-8" aria-labelledby="admin-login-title">
            <p className="jshs-eyebrow">多因子安全登入</p>
            <h2 id="admin-login-title" className="mt-2 text-3xl font-bold">管理者身分核驗</h2>
            <p className="mt-3 text-sm leading-6 jshs-muted-copy">
              請依序完成身分核對。第一步請點擊下方使用授權的 LINE 帳號進行身分認證。
            </p>

            {error ? (
              <p className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold leading-6 text-rose-900" role="alert">
                {loginErrorMessage(error)}
              </p>
            ) : null}

            {params.logged_out ? (
              <p className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-bold text-emerald-800" role="status">
                已安全登出。
              </p>
            ) : null}

            <div className="mt-5 space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-600">
              <div className="flex items-center gap-2 text-emerald-700 font-bold">
                <span>🛡️ 第 1 關</span>
                <span>Cloudflare Zero Trust 邊界保護（已啟用）</span>
              </div>
              <div className="flex items-center gap-2 text-amber-700 font-bold">
                <span>👉 第 2 關</span>
                <span>LINE 管理員白名單身分認證（當前關卡）</span>
              </div>
              <div className="flex items-center gap-2 text-slate-400">
                <span>📧 第 3 關</span>
                <span>管理員專屬信箱 6 位數一次性驗證碼 (OTP)</span>
              </div>
              <div className="flex items-center gap-2 text-slate-400">
                <span>📱 第 4 關</span>
                <span>Google Authenticator 雙因子即時動態碼</span>
              </div>
            </div>

            {isLineReady ? (
              <a
                className="mt-6 inline-flex w-full items-center justify-center px-5 py-4 text-base font-bold jshs-button-primary cursor-pointer"
                href="/api/admin/line/start"
              >
                使用 LINE 登入
              </a>
            ) : (
              <p className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold leading-6 text-amber-900">
                尚未設定 LINE Login，請先設定 LINE_LOGIN_CHANNEL_ID 與 LINE_LOGIN_CHANNEL_SECRET。
              </p>
            )}

            <div className="mt-5 flex items-center justify-between text-xs">
              <Link className="font-bold text-[var(--jshs-primary)] hover:underline" href="/">
                ← 回到前台
              </Link>
              <span className="text-slate-400">JSHS 國防級縱深防衛架構</span>
            </div>
          </section>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}

function loginErrorMessage(error: string) {
  if (error === "line_setup") return "尚未設定 LINE Login。";
  if (error === "line_state") return "LINE 登入驗證逾時，請重新登入。";
  if (error === "line_callback") return "LINE 回傳資料不完整，請重新登入。";
  if (error === "line_allowlist" || error === "line_forbidden") {
    return "此 LINE 帳號未獲得管理員授權。若您是系統負責人，請確認帳號已列於管理員白名單中。";
  }
  if (error === "email_send_failed") return "驗證信件寄送失敗，請確認郵件服務設定後重試。";
  if (error === "session_expired") return "驗證作業已逾時，請重新使用 LINE 發起登入。";
  if (error === "line_failed") return "LINE 登入失敗，請稍後再試。";
  return "登入失敗，請重新登入。";
}
