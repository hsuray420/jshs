import type { LineQuickReply } from "./line-quick-replies";

const textEncoder = new TextEncoder();

async function getEnvVar(name: string): Promise<string> {
  // 1. Check cloudflare:workers env (where Wrangler secrets live in workerd runtime)
  try {
    const cf = await import("cloudflare:workers");
    const cfEnv = cf?.env as unknown as Record<string, unknown> | undefined;
    if (cfEnv && typeof cfEnv[name] === "string" && cfEnv[name]) {
      return cfEnv[name] as string;
    }
  } catch {}

  // 2. Check process.env
  if (typeof process !== "undefined" && process.env && process.env[name]) {
    return process.env[name]!;
  }

  // 3. Check globalThis.env
  const globalEnv = (globalThis as unknown as { env?: Record<string, unknown> })?.env;
  if (globalEnv && typeof globalEnv[name] === "string" && globalEnv[name]) {
    return globalEnv[name] as string;
  }

  return "";
}

/**
 * Retrieve the LINE Messaging API Channel Secret.
 * Prioritizes LINE_MESSAGING_CHANNEL_SECRET, falling back to LINE_CHANNEL_SECRET.
 */
export async function getLineMessagingSecret(): Promise<string> {
  const messagingSecret = await getEnvVar("LINE_MESSAGING_CHANNEL_SECRET");
  if (messagingSecret) return messagingSecret;
  return await getEnvVar("LINE_CHANNEL_SECRET");
}

/**
 * Retrieve the LINE Messaging API Channel Access Token.
 */
export async function getLineChannelAccessToken(): Promise<string> {
  return await getEnvVar("LINE_CHANNEL_ACCESS_TOKEN");
}

/**
 * Verify the x-line-signature header using HMAC-SHA256.
 */
export async function verifyLineMessagingSignature(
  body: string,
  signature: string | null
): Promise<{ configured: boolean; valid: boolean }> {
  const secret = await getLineMessagingSecret();
  if (!secret) return { configured: false, valid: false };
  if (!signature) return { configured: true, valid: false };

  try {
    const key = await crypto.subtle.importKey(
      "raw",
      textEncoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const mac = await crypto.subtle.sign("HMAC", key, textEncoder.encode(body));
    const expected = btoa(String.fromCharCode(...new Uint8Array(mac)));

    return { configured: true, valid: signature === expected };
  } catch {
    return { configured: true, valid: false };
  }
}

/**
 * Call the LINE Loading Animation API to display a typing indicator in chat.
 * Endpoint: POST https://api.line.me/v2/bot/chat/loading/start
 * @param chatId The user's LINE userId
 * @param loadingSeconds Number of seconds (multiple of 5, between 5 and 60). Default 20.
 */
export async function startLineLoadingAnimation(
  chatId: string,
  loadingSeconds = 20
): Promise<boolean> {
  const token = await getLineChannelAccessToken();
  if (!token || !chatId) return false;

  try {
    const response = await fetch("https://api.line.me/v2/bot/chat/loading/start", {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        chatId,
        loadingSeconds: Math.min(60, Math.max(5, loadingSeconds)),
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Reply to a user's message using the LINE Reply API.
 * Endpoint: POST https://api.line.me/v2/bot/message/reply
 * Never uses push message API, strictly uses replyToken.
 */
export async function replyLineMessage(
  replyToken: string,
  text: string,
  quickReply?: LineQuickReply
): Promise<{ ok: boolean; error?: string }> {
  const token = await getLineChannelAccessToken();
  if (!token) {
    return { ok: false, error: "line_channel_access_token_missing" };
  }
  if (!replyToken) {
    return { ok: false, error: "line_reply_token_missing" };
  }

  const sanitizedText = text.slice(0, 1000);

  const messagePayload: Record<string, unknown> = {
    type: "text",
    text: sanitizedText,
  };
  if (quickReply && Array.isArray(quickReply.items) && quickReply.items.length > 0) {
    messagePayload.quickReply = quickReply;
  }

  try {
    const response = await fetch("https://api.line.me/v2/bot/message/reply", {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        replyToken,
        messages: [messagePayload],
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      return { ok: false, error: `line_reply_failed:${response.status}:${detail}` };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "line_reply_network_failed",
    };
  }
}
