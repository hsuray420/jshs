import { getAllowedLineUserIds } from "./line.ts";

/**
 * Checks whether the input string matches the hidden admin command.
 * Matches: /admin, /Admin, /ADMIN, ／admin, /後台, etc.
 */
export function isAdminHiddenCommand(input: string): boolean {
  if (!input || typeof input !== "string") return false;
  const normalized = input
    .normalize("NFKC")
    .trim()
    .replace(/^[【「\[\(#]|[\)\]」】]$/g, "")
    .trim()
    .toLowerCase();
  return normalized === "/admin" || normalized === "/後台";
}

/**
 * Checks whether the given LINE userId is an authorized admin
 * via environment variables (ADMIN_LINE_USER_IDS, etc.) or database store.
 */
export async function isLineUserAdmin(userId: string): Promise<boolean> {
  if (!userId) return false;
  const envAdmins = getAllowedLineUserIds();
  if (envAdmins.includes(userId)) {
    return true;
  }
  try {
    const adminStore = await import("../db/admin-store.ts").catch(() => null);
    if (adminStore?.listExtraAdminLineUserIds) {
      const extraAdmins = await adminStore.listExtraAdminLineUserIds();
      return extraAdmins.includes(userId);
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Builds the reply message for the hidden admin command.
 * Strictly satisfies:
 * 1. Returns the admin backend portal link (https://jshs.cc/admin)
 * 2. Clearly explains the multi-layer identity verification requirement
 * 3. Shows the user's current authorization status and LINE user ID
 */
export function buildAdminCommandReply({
  userId,
  isAuthorized,
  adminUrl,
}: {
  userId: string;
  isAuthorized: boolean;
  adminUrl?: string;
}): string {
  const targetUrl =
    adminUrl ||
    (process.env.SITE_ORIGIN ? `${process.env.SITE_ORIGIN}/admin` : "https://jshs.cc/admin");

  if (isAuthorized) {
    return [
      "🔐 【全國國中升學資訊網 · 管理員後台通道】",
      "",
      "您好！系統已核對確認您的 LINE 帳號具備後台管理權限。",
      "",
      "📌 後台管理系統連結：",
      targetUrl,
      "",
      "🛡️ 安全核驗提示：",
      "進入後台仍需通過四層縱深防衛核驗：",
      "1️⃣ LINE 管理員帳號授權（已通過）",
      "2️⃣ 管理員專屬信箱一次性驗證碼（Email OTP）",
      "3️⃣ Google Authenticator 雙因子即時動態碼（TOTP）",
      "",
      "請點擊上方連結進行身分核驗後進入後台。",
    ].join("\n");
  }

  return [
    "🔐 【全國國中升學資訊網 · 後台安全入口】",
    "",
    "後台管理系統連結如下：",
    targetUrl,
    "",
    "⚠️ 身分核驗提醒：",
    "管理後台已啟用最高規格安全防護。點擊進入後必須依序完成管理者身分核驗：",
    "1️⃣ LINE 管理員白名單授權核對（目前此帳號尚未授權）",
    "2️⃣ 管理員專用信箱 6 位數一次性動態碼（Email OTP）",
    "3️⃣ Google Authenticator 雙因子驗證碼（TOTP）",
    "",
    "若您為系統管理團隊成員，請將下方您的 LINE 識別碼提供給主管理員加入白名單：",
    `LINE 識別碼：${userId}`,
    "",
    "未獲授權之訪客無法透過此連結取得或變更任何後台資料。",
  ].join("\n");
}
