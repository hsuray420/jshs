import { cookies } from "next/headers";
import { getSiteSetting, upsertSiteSetting } from "../db/admin-store";
import {
  ADMIN_TARGET_EMAIL,
  generateOtpCode,
  hashOtpCode,
  MAX_VERIFY_ATTEMPTS,
  OTP_VALIDITY_SECONDS,
  sendAdminOtpEmail,
} from "./admin-email-otp";
import { generateTotpSecret, verifyTotpToken } from "./totp";
import type { AdminRole, AdminSession } from "../app/admin/auth";

const ADMIN_CHALLENGE_COOKIE = "jshs_admin_challenge";

export type AdminChallengePayload = {
  lineUserId: string;
  displayName: string;
  pictureUrl?: string;
  role: AdminRole;
  email: string;
  otpHash: string;
  otpSalt: string;
  expires: number;
  attempts: number;
  emailVerified?: boolean;
};

export type TotpConfig = {
  secret: string;
  confirmed: boolean;
};

/**
 * Retrieve or initialize the administrator TOTP configuration in D1 site_settings.
 */
export async function getAdminTotpConfig(): Promise<TotpConfig> {
  const secretSetting = await getSiteSetting("admin_totp_secret");
  const confirmedSetting = await getSiteSetting("admin_totp_confirmed");

  if (secretSetting?.value) {
    return {
      secret: secretSetting.value,
      confirmed: confirmedSetting?.value === "true",
    };
  }

  // Generate a new 20-byte (32-char Base32) TOTP secret
  const newSecret = generateTotpSecret(20);
  await upsertSiteSetting("admin_totp_secret", newSecret, "system_init");
  await upsertSiteSetting("admin_totp_confirmed", "false", "system_init");

  return {
    secret: newSecret,
    confirmed: false,
  };
}

/**
 * Mark the administrator TOTP setup as confirmed.
 */
export async function confirmAdminTotp(): Promise<void> {
  await upsertSiteSetting("admin_totp_confirmed", "true", "admin_verification");
}

/**
 * Start a 2FA challenge after LINE authentication succeeds.
 * Generates an Email OTP, sends it to hsuray420@gmail.com, and issues a signed challenge cookie.
 */
export async function startAdmin2FAChallenge({
  admin,
  ipAddress,
}: {
  admin: Omit<AdminSession, "email">;
  ipAddress?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const email = ADMIN_TARGET_EMAIL;
  const otpCode = generateOtpCode();
  const otpSalt = `${admin.lineUserId}_${Date.now()}`;
  const secret = getSessionSecret();
  const otpHash = await hashOtpCode(otpCode, secret, otpSalt);

  const payload: AdminChallengePayload = {
    lineUserId: admin.lineUserId,
    displayName: admin.displayName,
    pictureUrl: admin.pictureUrl,
    role: admin.role,
    email,
    otpHash,
    otpSalt,
    expires: Date.now() + OTP_VALIDITY_SECONDS * 1000,
    attempts: 0,
    emailVerified: false,
  };

  // Dispatch the email
  const emailResult = await sendAdminOtpEmail({
    to: email,
    code: otpCode,
    ipAddress,
  });

  if (!emailResult.ok && process.env.NODE_ENV === "production") {
    return { ok: false, error: emailResult.error };
  }

  await setChallengeCookie(payload);
  return { ok: true };
}

/**
 * Verify only the Email OTP against the active challenge (Step 1).
 * On success, sets emailVerified = true in the challenge cookie.
 */
export async function verifyAdminEmailOtp({
  emailCode,
}: {
  emailCode: string;
}): Promise<
  | { success: true }
  | {
      success: false;
      reason: "no_challenge" | "expired" | "max_attempts" | "invalid_email_code";
      attempts: number;
    }
> {
  const challenge = await getAdminChallenge();
  if (!challenge) {
    return { success: false, reason: "no_challenge", attempts: 0 };
  }

  if (Date.now() > challenge.expires) {
    await clearAdminChallengeCookie();
    return { success: false, reason: "expired", attempts: challenge.attempts };
  }

  if (challenge.attempts >= MAX_VERIFY_ATTEMPTS) {
    await clearAdminChallengeCookie();
    return { success: false, reason: "max_attempts", attempts: challenge.attempts };
  }

  const secret = getSessionSecret();
  const candidateHash = await hashOtpCode(emailCode.trim(), secret, challenge.otpSalt);
  if (!constantTimeEqual(candidateHash, challenge.otpHash)) {
    challenge.attempts += 1;
    if (challenge.attempts >= MAX_VERIFY_ATTEMPTS) {
      await clearAdminChallengeCookie();
      return { success: false, reason: "max_attempts", attempts: challenge.attempts };
    }
    await setChallengeCookie(challenge);
    return { success: false, reason: "invalid_email_code", attempts: challenge.attempts };
  }

  // Mark step 1 email verified
  challenge.emailVerified = true;
  await setChallengeCookie(challenge);
  return { success: true };
}

/**
 * Verify only the Google Authenticator TOTP against the active challenge (Step 2).
 * Requires emailVerified to be true.
 */
export async function verifyAdminTotp({
  totpCode,
}: {
  totpCode: string;
}): Promise<
  | { success: true; session: Omit<AdminSession, "email"> }
  | {
      success: false;
      reason: "no_challenge" | "expired" | "max_attempts" | "email_not_verified" | "invalid_totp_code";
      attempts: number;
    }
> {
  const challenge = await getAdminChallenge();
  if (!challenge) {
    return { success: false, reason: "no_challenge", attempts: 0 };
  }

  if (Date.now() > challenge.expires) {
    await clearAdminChallengeCookie();
    return { success: false, reason: "expired", attempts: challenge.attempts };
  }

  if (challenge.attempts >= MAX_VERIFY_ATTEMPTS) {
    await clearAdminChallengeCookie();
    return { success: false, reason: "max_attempts", attempts: challenge.attempts };
  }

  if (!challenge.emailVerified) {
    return { success: false, reason: "email_not_verified", attempts: challenge.attempts };
  }

  const totpConfig = await getAdminTotpConfig();
  const isTotpValid = await verifyTotpToken(totpCode.trim(), totpConfig.secret, {
    window: 1, // allow +/- 30s
  });

  if (!isTotpValid) {
    challenge.attempts += 1;
    if (challenge.attempts >= MAX_VERIFY_ATTEMPTS) {
      await clearAdminChallengeCookie();
      return { success: false, reason: "max_attempts", attempts: challenge.attempts };
    }
    await setChallengeCookie(challenge);
    return { success: false, reason: "invalid_totp_code", attempts: challenge.attempts };
  }

  // If first time, confirm TOTP
  if (!totpConfig.confirmed) {
    await confirmAdminTotp();
  }

  // Clear challenge cookie
  await clearAdminChallengeCookie();

  return {
    success: true,
    session: {
      lineUserId: challenge.lineUserId,
      displayName: challenge.displayName,
      pictureUrl: challenge.pictureUrl,
      role: challenge.role,
    },
  };
}

/**
 * Verify both Email OTP and Google Authenticator TOTP against the active challenge.
 */
export async function verifyAdmin2FA({
  emailCode,
  totpCode,
}: {
  emailCode?: string;
  totpCode: string;
}): Promise<
  | { success: true; session: Omit<AdminSession, "email"> }
  | { success: false; reason: "no_challenge" | "expired" | "max_attempts" | "invalid_email_code" | "invalid_totp_code" }
> {
  const challenge = await getAdminChallenge();
  if (!challenge) {
    return { success: false, reason: "no_challenge" };
  }

  if (Date.now() > challenge.expires) {
    await clearAdminChallengeCookie();
    return { success: false, reason: "expired" };
  }

  if (challenge.attempts >= MAX_VERIFY_ATTEMPTS) {
    await clearAdminChallengeCookie();
    return { success: false, reason: "max_attempts" };
  }

  // 1. Verify Email OTP if not already marked verified
  if (!challenge.emailVerified) {
    if (!emailCode) {
      return { success: false, reason: "invalid_email_code" };
    }
    const secret = getSessionSecret();
    const candidateHash = await hashOtpCode(emailCode.trim(), secret, challenge.otpSalt);
    if (!constantTimeEqual(candidateHash, challenge.otpHash)) {
      challenge.attempts += 1;
      await setChallengeCookie(challenge);
      return { success: false, reason: "invalid_email_code" };
    }
    challenge.emailVerified = true;
  }

  // 2. Verify Google Authenticator TOTP
  const totpConfig = await getAdminTotpConfig();
  const isTotpValid = await verifyTotpToken(totpCode.trim(), totpConfig.secret, {
    window: 1, // allow +/- 30s
  });

  if (!isTotpValid) {
    challenge.attempts += 1;
    await setChallengeCookie(challenge);
    return { success: false, reason: "invalid_totp_code" };
  }

  // If first time, confirm TOTP
  if (!totpConfig.confirmed) {
    await confirmAdminTotp();
  }

  // Clear challenge cookie
  await clearAdminChallengeCookie();

  return {
    success: true,
    session: {
      lineUserId: challenge.lineUserId,
      displayName: challenge.displayName,
      pictureUrl: challenge.pictureUrl,
      role: challenge.role,
    },
  };
}

/**
 * Resend the Email OTP if the current challenge is still active.
 */
export async function resendAdminOtpEmail(ipAddress?: string): Promise<{ ok: boolean; error?: string }> {
  const challenge = await getAdminChallenge();
  if (!challenge) return { ok: false, error: "no_challenge" };

  const otpCode = generateOtpCode();
  const secret = getSessionSecret();
  const otpHash = await hashOtpCode(otpCode, secret, challenge.otpSalt);

  challenge.otpHash = otpHash;
  challenge.expires = Date.now() + OTP_VALIDITY_SECONDS * 1000;
  challenge.attempts = 0; // reset attempts for fresh code
  challenge.emailVerified = false; // reset email verification for fresh code

  const emailResult = await sendAdminOtpEmail({
    to: challenge.email,
    code: otpCode,
    ipAddress,
  });

  if (!emailResult.ok && process.env.NODE_ENV === "production") {
    return { ok: false, error: emailResult.error };
  }

  await setChallengeCookie(challenge);
  return { ok: true };
}

export async function getAdminChallenge(): Promise<AdminChallengePayload | null> {
  const cookieStore = await cookies();
  const session = cookieStore.get(ADMIN_CHALLENGE_COOKIE)?.value;
  if (!session) return null;

  const [payload, signature] = session.split(".");
  if (!payload || !signature) return null;

  const expected = await signSession(payload);
  if (!constantTimeEqual(signature, expected)) return null;

  try {
    const data = JSON.parse(fromBase64Url(payload));
    if (!data || typeof data.lineUserId !== "string" || !data.otpHash) return null;
    return data as AdminChallengePayload;
  } catch {
    return null;
  }
}

export async function clearAdminChallengeCookie() {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_CHALLENGE_COOKIE, "", {
    httpOnly: true,
    maxAge: 0,
    path: "/",
    sameSite: "lax",
    secure: true,
  });
}

async function setChallengeCookie(payload: AdminChallengePayload) {
  const encodedPayload = toBase64Url(JSON.stringify(payload));
  const signature = await signSession(encodedPayload);
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_CHALLENGE_COOKIE, `${encodedPayload}.${signature}`, {
    httpOnly: true,
    maxAge: OTP_VALIDITY_SECONDS,
    path: "/",
    sameSite: "lax",
    secure: true,
  });
}

function getSessionSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.LINE_LOGIN_CHANNEL_SECRET ||
    (process.env.NODE_ENV !== "production" ? "jshs-dev-session-secret-key-32-chars-minimum!!" : "")
  );
}

async function signSession(payload: string): Promise<string> {
  const secret = getSessionSecret();
  if (!secret) return "";

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(signature))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i += 1) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

function toBase64Url(value: string): string {
  return btoa(value).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string): string {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  return atob(padded);
}
