import { cookies } from "next/headers";
import { resolveAdminRole } from "../../../../admin/auth";
import { startAdmin2FAChallenge } from "../../../../../lib/admin-2fa";
import { listExtraAdminLineUserIds } from "../../../../../db/admin-store";
import {
  exchangeLineCode,
  getAllowedLineUserIds,
  verifyLineIdToken,
} from "../../../../../lib/line";

export const dynamic = "force-dynamic";

const LINE_STATE_COOKIE = "jshs_line_oauth_state";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");
  if (error) return redirectTo(url, `/admin/login?error=${encodeURIComponent(error)}`);
  if (!code || !state) return redirectTo(url, "/admin/login?error=line_callback");

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(LINE_STATE_COOKIE)?.value;
  cookieStore.set(LINE_STATE_COOKIE, "", {
    httpOnly: true,
    maxAge: 0,
    path: "/",
    sameSite: "lax",
    secure: true,
  });
  if (!expectedState || expectedState !== state) {
    return redirectTo(url, "/admin/login?error=line_state");
  }

  const origin = url.origin;
  try {
    const token = await exchangeLineCode({ code, origin });
    const profile = await verifyLineIdToken(token.id_token || "");
    const allowedIds = [
      ...getAllowedLineUserIds(),
      ...(await listExtraAdminLineUserIds()),
    ];
    if (!allowedIds.length) {
      return redirectTo(url, "/admin/login?error=line_allowlist");
    }
    if (!allowedIds.includes(profile.userId)) {
      return redirectTo(url, "/admin/login?error=line_forbidden");
    }

    const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || undefined;
    const challengeResult = await startAdmin2FAChallenge({
      admin: {
        lineUserId: profile.userId,
        displayName: profile.displayName,
        pictureUrl: profile.pictureUrl,
        role: resolveAdminRole(profile.userId),
      },
      ipAddress: ip,
    });

    if (!challengeResult.ok) {
      console.error("Failed to start admin 2FA challenge:", challengeResult.error);
      return redirectTo(url, "/admin/login?error=email_send_failed");
    }

    return redirectTo(url, "/admin/verify");
  } catch (callbackError) {
    console.error("LINE login callback failed", callbackError);
    return redirectTo(url, "/admin/login?error=line_failed");
  }
}

function redirectTo(currentUrl: URL, path: string) {
  return Response.redirect(new URL(path, currentUrl.origin), 303);
}
