import { getCoreDatabase } from "./bindings";

export const LINE_AI_DAILY_LIMIT = 20;

const inMemoryDedupSet = new Set<string>();
const MAX_IN_MEMORY_DEDUP = 1000;

export async function ensureLineWebhookDedupSchema() {
  const db = getCoreDatabase();
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS line_webhook_dedup (
        event_id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL
      )`
    )
    .run();
}

/**
 * Check if a LINE webhook event ID has already been received/processed.
 * Returns true if it is a duplicate, false if it is new.
 */
export async function isDuplicateWebhookEvent(eventId?: string): Promise<boolean> {
  if (!eventId || typeof eventId !== "string" || !eventId.trim()) {
    return false;
  }
  const cleanId = eventId.trim();

  if (inMemoryDedupSet.has(cleanId)) {
    return true;
  }

  // Manage in-memory cache size
  if (inMemoryDedupSet.size >= MAX_IN_MEMORY_DEDUP) {
    const oldest = inMemoryDedupSet.values().next().value;
    if (oldest) inMemoryDedupSet.delete(oldest);
  }
  inMemoryDedupSet.add(cleanId);

  try {
    await ensureLineWebhookDedupSchema();
    const db = getCoreDatabase();

    const existing = await db
      .prepare("SELECT event_id FROM line_webhook_dedup WHERE event_id = ?")
      .bind(cleanId)
      .first<{ event_id: string }>();

    if (existing) {
      return true;
    }

    const now = new Date().toISOString();
    await db
      .prepare("INSERT INTO line_webhook_dedup (event_id, created_at) VALUES (?, ?)")
      .bind(cleanId, now)
      .run();

    return false;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("UNIQUE") || msg.includes("constraint")) {
      return true;
    }
    return false;
  }
}

export async function ensureLineAiRateLimitSchema() {
  const db = getCoreDatabase();
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS line_ai_rate_limits (
        user_hash TEXT NOT NULL,
        date TEXT NOT NULL,
        count INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (user_hash, date)
      )`
    )
    .run();
}

/**
 * Returns today's date formatted as YYYY-MM-DD in the Asia/Taipei (UTC+8) timezone.
 */
export function getTaipeiDateString(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei" }).format(date);
}

/**
 * Hash a user identifier using SHA-256 to ensure zero PII is stored.
 */
export async function hashLineUserId(userId: string): Promise<string> {
  const buffer = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(userId.trim())
  );
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");
}

export type LineAiQuotaResult = {
  allowed: boolean;
  remaining: number;
  count: number;
  limit: number;
};

/**
 * Check whether a LINE user has exceeded their daily quota and increment if permitted.
 */
export async function checkAndIncrementLineAiQuota(
  userId: string,
  limit = LINE_AI_DAILY_LIMIT
): Promise<LineAiQuotaResult> {
  await ensureLineAiRateLimitSchema();
  const db = getCoreDatabase();
  const userHash = await hashLineUserId(userId);
  const today = getTaipeiDateString();

  // Read existing count for today
  const existing = await db
    .prepare(
      "SELECT count FROM line_ai_rate_limits WHERE user_hash = ? AND date = ?"
    )
    .bind(userHash, today)
    .first<{ count: number }>();

  const currentCount = existing?.count ?? 0;
  if (currentCount >= limit) {
    return {
      allowed: false,
      remaining: 0,
      count: currentCount,
      limit,
    };
  }

  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO line_ai_rate_limits (user_hash, date, count, updated_at)
       VALUES (?, ?, 1, ?)
       ON CONFLICT(user_hash, date) DO UPDATE SET
         count = count + 1,
         updated_at = excluded.updated_at`
    )
    .bind(userHash, today, now)
    .run();

  const newCount = currentCount + 1;
  return {
    allowed: true,
    remaining: Math.max(0, limit - newCount),
    count: newCount,
    limit,
  };
}
