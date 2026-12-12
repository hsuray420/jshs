import { after } from "next/server";
import { getRequestExecutionContext } from "vinext/shims/request-context";
import {
  verifyLineMessagingSignature,
  startLineLoadingAnimation,
  replyLineMessage,
} from "@/lib/line-messaging";
import {
  checkAndIncrementLineAiQuota,
  isDuplicateWebhookEvent,
} from "@/db/line-bot-store";
import {
  askAssistant,
  formatLineReply,
  getAssistantFastReply,
} from "@/lib/assistant-service";
import {
  buildQuickReply,
  type QuickReplyCategory,
} from "@/lib/line-quick-replies";
import {
  isAdminHiddenCommand,
  isLineUserAdmin,
  buildAdminCommandReply,
} from "@/lib/line-admin-command";

export const dynamic = "force-dynamic";

type LineWebhookEvent = {
  type: string;
  webhookEventId?: string;
  replyToken?: string;
  source?: {
    type?: string;
    userId?: string;
  };
  message?: {
    type?: string;
    id?: string;
    text?: string;
  };
};

export const GUIDANCE_MESSAGES: Record<QuickReplyCategory, string> = {
  general: [
    "🤖 您好！我是「升學 AI 智慧助理」",
    "",
    "您現在可以直接在此對話框發送任何升學問題，我會運用全國 15 區官方知識庫為您即時解答：",
    "• 各就學區免試超額比序規則",
    "• 各高中職特色與招生科別",
    "• 115 年會考重要日程與志願選填",
    "",
    "───────────────",
    "👤 需要真人專人客服？請點選下方第一個按鈕「👤 聯繫真人客服」或直接輸入「真人客服」！",
  ].join("\n"),

  admission_rules: [
    "想要了解哪一個就學區的升學與超額比序規則呢？",
    "",
    "可以直接在下方點選常見問題，或直接輸入你想了解的就學區（例如「基北區超額比序」、「中投區志願序扣分」、「多元學習如何拿滿分」）：",
  ].join("\n"),

  school_info: [
    "想查詢全臺哪一所高中職的特色、招生科別或入學資訊呢？",
    "",
    "可以直接點選下方熱門學校範例，或直接輸入學校全名或簡稱（例如「建國中學」、「台中一中」、「高雄中學」）：",
  ].join("\n"),

  schedule: [
    "115 年國中教育會考重要時程資訊如下：",
    "• 會考考試日期：115 年 5 月中旬（週六、日）",
    "• 成績寄發與查詢：6 月上旬",
    "• 志願選填與放榜報到：6 月中下旬至 7 月初",
    "",
    "點選下方常見日程問題可快速查看更多細節：",
  ].join("\n"),

  score_calc: [
    "想要試算各區會考積分與超額比序總分嗎？",
    "",
    "因為積分試算需比對各區繁複規章（如 108 方案、志願序扣分、多元學習表現等），推薦直接使用網站專屬「落點與積分試算工具」：",
    "https://jshs.cc/tools",
    "",
    "您也可以點選下方查看各區試算說明：",
  ].join("\n"),

  human_service: [
    "👤 您好！以下是「真人客服」與諮詢服務管道：",
    "",
    "本 LINE 官方帳號平時由升學 AI 助理提供 24 小時即時自動解答。若您有特殊個案諮詢、合作接洽、帳號問題或資料勘誤需求，可透過以下方式聯繫真人團隊：",
    "",
    "1️⃣ 直接在對話框留言：請留下您的問題、聯絡 Email 或電話，真人客服團隊將於服務時間內盡快閱覽並回覆。",
    "2️⃣ 官網客服支援中心：https://jshs.cc/support",
    "3️⃣ 問題回報與勘誤：https://jshs.cc/trust/report",
    "",
    "💡 若要繼續由 AI 助理為您解答會考與升學問題，請隨時點選下方「🤖 切換回 AI 發問」！",
  ].join("\n"),
};

/**
 * Match user input against rich menu fixed keywords with whitespace and NFKC normalization.
 */
export function matchRichMenuKeyword(input: string): QuickReplyCategory | null {
  if (!input || typeof input !== "string") return null;
  const normalized = input
    .normalize("NFKC")
    .trim()
    .replace(/^[【「\[\(#]|[\)\]」】]$/g, "")
    .trim();

  if (
    normalized === "問小幫手" ||
    normalized === "問問小幫手" ||
    normalized === "升學小幫手" ||
    normalized === "小幫手" ||
    normalized === "AI小幫手" ||
    normalized === "問問AI小幫手" ||
    normalized === "問AI小幫手"
  ) {
    return "general";
  }
  if (
    normalized === "升學規則" ||
    normalized === "超額比序" ||
    normalized === "比序規則"
  ) {
    return "admission_rules";
  }
  if (
    normalized === "學校資訊" ||
    normalized === "找學校" ||
    normalized === "高中職資訊"
  ) {
    return "school_info";
  }
  if (
    normalized === "會考日程" ||
    normalized === "重要日程" ||
    normalized === "日程表"
  ) {
    return "schedule";
  }
  if (
    normalized === "算積分" ||
    normalized === "會考積分" ||
    normalized === "落點分析" ||
    normalized === "成績試算"
  ) {
    return "score_calc";
  }
  if (
    normalized === "聯繫真人客服" ||
    normalized === "真人客服" ||
    normalized === "轉接真人" ||
    normalized === "找真人" ||
    normalized === "專人服務" ||
    normalized === "真人" ||
    normalized === "客服"
  ) {
    return "human_service";
  }
  return null;
}

export async function POST(request: Request) {
  const body = await request.text();
  const signature = request.headers.get("x-line-signature");
  const verification = await verifyLineMessagingSignature(body, signature);

  if (!verification.configured) {
    return Response.json(
      {
        ok: false,
        status: "setup_required",
        message: "服務目前暫時無法使用。",
      },
      { status: 503 }
    );
  }

  if (!verification.valid) {
    return Response.json(
      { ok: false, status: "invalid_signature" },
      { status: 401 }
    );
  }

  const events = parseLineEvents(body);

  // When LINE Developers clicks "Verify", events is empty []. Return 200 immediately.
  if (events.length === 0) {
    return Response.json({
      ok: true,
      status: "received",
      recorded: 0,
    });
  }

  // Background dispatch: schedule with ExecutionContext waitUntil or Next.js after()
  const backgroundWork = (async () => {
    for (const event of events) {
      try {
        await handleLineEvent(event);
      } catch (err) {
        console.error(
          "Unhandled error in LINE event handler",
          err instanceof Error ? err.message : "unknown_error"
        );
      }
    }
  })();

  scheduleBackground(backgroundWork);

  return Response.json({
    ok: true,
    status: "received",
    recorded: events.length,
  });
}

export async function GET() {
  return Response.json({ ok: true, service: "jshs_line_webhook" });
}

function parseLineEvents(body: string): LineWebhookEvent[] {
  try {
    const parsed = JSON.parse(body) as { events?: LineWebhookEvent[] };
    return Array.isArray(parsed.events) ? parsed.events : [];
  } catch {
    return [];
  }
}

async function handleLineEvent(event: LineWebhookEvent) {
  // 1. Check deduplication by webhookEventId if provided
  if (event.webhookEventId) {
    const isDuplicate = await isDuplicateWebhookEvent(event.webhookEventId);
    if (isDuplicate) {
      return;
    }
  }

  // 2. Silently ignore unsupported events (unfollow, join, leave, postback, beacon, etc.)
  if (event.type !== "follow" && event.type !== "message") {
    return;
  }

  const replyToken = event.replyToken;
  if (!replyToken) return;

  // Single replyToken consumption guarantee
  let replied = false;
  const sendReply = async (
    text: string,
    quickReply?: ReturnType<typeof buildQuickReply>
  ) => {
    if (replied) return;
    replied = true;
    return await replyLineMessage(replyToken, text, quickReply);
  };

  // 3. Follow event (user adds bot as friend)
  if (event.type === "follow") {
    const welcome = [
      "歡迎加入全國國中升學資訊網！我是升學 AI 小幫手 🤖🎓",
      "",
      "您現在可以直接在對話框傳訊息問我（我是 AI 助理，隨時在線為您解答）：",
      "• 各就學區免試入學與超額比序規則",
      "• 各公私立高中職學校特色與招生科別",
      "• 會考重要日程與志願選填流程",
      "",
      "想使用成績試算、落點分析與找學校工具，歡迎前往官網：",
      "https://jshs.cc",
    ].join("\n");
    await sendReply(welcome, buildQuickReply("general"));
    return;
  }

  // 4. Only handle 1-on-1 user messages
  if (event.source?.type && event.source.type !== "user") return;

  const message = event.message;
  if (!message) return;

  // 5. Reject non-text messages (images, stickers, files, audio, etc.)
  if (message.type !== "text" || typeof message.text !== "string") {
    await sendReply(
      "目前小幫手只能回答文字問題。您可以輸入想了解的升學規則、學校名稱或日程問題！\n\n更多功能請參考官網：https://jshs.cc",
      buildQuickReply("general")
    );
    return;
  }

  const userId = event.source?.userId;
  if (!userId) return;

  const rawQuestion = message.text;
  const normalizedQuestion = rawQuestion.normalize("NFKC").trim();

  // 6. Handle Rich Menu fixed keywords (no AI call, no quota deduction)
  const menuCategory = matchRichMenuKeyword(normalizedQuestion);
  if (menuCategory) {
    await sendReply(
      GUIDANCE_MESSAGES[menuCategory],
      buildQuickReply(menuCategory)
    );
    return;
  }

  // 6.1 Handle hidden admin command (/admin) without deducting AI quota
  if (isAdminHiddenCommand(normalizedQuestion)) {
    const isAuthorized = await isLineUserAdmin(userId);
    const replyText = buildAdminCommandReply({ userId, isAuthorized });
    await sendReply(replyText, buildQuickReply("general"));
    return;
  }

  // 7. Check question length
  if (normalizedQuestion.length < 2) {
    await sendReply(
      "請輸入至少兩個字的問題，例如：「彰化區超額比序」、「建國中學特色」或「會考日期」。",
      buildQuickReply("general")
    );
    return;
  }

  // 8. Fast replies (greetings or calculation tool redirects)
  const fastReply = getAssistantFastReply(normalizedQuestion);
  if (fastReply) {
    if (fastReply.type === "action") {
      const reply = `${fastReply.action.reason}\n\n成績與積分試算請直接前往本站專用工具：\nhttps://jshs.cc/tools`;
      await sendReply(reply, buildQuickReply("score_calc"));
      return;
    }
    const reply = `${fastReply.answer}\n\n如需查閱各區學校與簡章資料，歡迎前往官網：\nhttps://jshs.cc`;
    await sendReply(reply, buildQuickReply("general"));
    return;
  }

  // 9. Rate limiting: 20 questions per day per LINE userId in D1
  const quota = await checkAndIncrementLineAiQuota(userId);
  if (!quota.allowed) {
    // Quota exhausted: provide website link, do NOT provide quick reply
    await sendReply(
      "您今日在 LINE 的發問次數已達上限（每日 20 則）。若有更多問題，歡迎直接前往官網小幫手繼續發問：\nhttps://jshs.cc/ai"
    );
    return;
  }

  // 10. Start LINE Loading Animation indicator
  await startLineLoadingAnimation(userId, 20);

  // 11. Execute AI Q&A
  try {
    const result = await askAssistant({ question: normalizedQuestion });
    if (!result.ok) {
      // AI failure: provide website link, do NOT provide quick reply
      await sendReply(
        "抱歉，目前小幫手連線稍忙或遇到狀況，請稍後再試。你也可以直接前往網站版小幫手發問：\nhttps://jshs.cc/ai"
      );
      return;
    }

    // 12. Format reply to plain text and attach reference link + quick replies
    const replyText = formatLineReply(result.answer, result.sources);
    await sendReply(replyText, buildQuickReply("general"));
  } catch (err) {
    console.error(
      "Assistant execution failed in LINE webhook",
      err instanceof Error ? err.message : "unknown_error"
    );
    await sendReply(
      "抱歉，目前小幫手連線稍忙或遇到狀況，請稍後再試。你也可以直接前往網站版小幫手發問：\nhttps://jshs.cc/ai"
    );
  }
}

/**
 * Schedule background execution using Cloudflare Workers ExecutionContext or Next.js after().
 */
function scheduleBackground(promise: Promise<unknown>) {
  try {
    const ctx = getRequestExecutionContext();
    if (ctx && typeof ctx.waitUntil === "function") {
      ctx.waitUntil(promise);
      return;
    }
  } catch {}

  try {
    after(async () => {
      await promise;
    });
    return;
  } catch {}

  promise.catch((err) => {
    console.error("Unhandled background rejection", err);
  });
}
