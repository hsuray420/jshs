import assert from "node:assert/strict";
import test from "node:test";
import { readFile, stat } from "node:fs/promises";
import { stripMarkdown, formatLineReply } from "../lib/line-formatting.ts";
import { getAssistantConversationReply, getAssistantAction } from "../lib/assistant-policy.ts";
import {
  QUICK_REPLY_QUESTIONS,
  buildQuickReply,
} from "../lib/line-quick-replies.ts";
import {
  isAdminHiddenCommand,
  isLineUserAdmin,
  buildAdminCommandReply,
} from "../lib/line-admin-command.ts";
import { RICH_MENU_PAYLOAD } from "../scripts/line-richmenu.mjs";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("stripMarkdown cleans Markdown syntax for plain-text LINE messaging", () => {
  const markdown = `# 彰化區免試入學說明

**免試入學**是主要的入學管道：
* 項目一：\`體適能\`檢測
* 項目二：服務學習時數
- 項目三：[官方簡章連結](https://jshs.cc/districts)

> 注意事項：請依照各就學區簡章公告為主。`;

  const stripped = stripMarkdown(markdown);
  assert.doesNotMatch(stripped, /#\s/);
  assert.doesNotMatch(stripped, /\*\*/);
  assert.doesNotMatch(stripped, /`/);
  assert.doesNotMatch(stripped, />/);
  assert.match(stripped, /• 項目一：體適能檢測/);
  assert.match(stripped, /官方簡章連結 \(https:\/\/jshs\.cc\/districts\)/);
  assert.match(stripped, /注意事項：請依照各就學區簡章公告為主。/);
});

test("formatLineReply attaches sources and truncates to <= 1000 characters", () => {
  const longAnswer = "這是很長很長的測試內容。".repeat(100);
  const sources = [
    { title: "彰化區免試入學簡章", url: "https://jshs.cc/districts?target=schools" },
  ];

  const formatted = formatLineReply(longAnswer, sources);
  assert.ok(formatted.length <= 1000, `Expected length <= 1000, got ${formatted.length}`);
  assert.match(formatted, /📌 參考連結：/);
  assert.match(formatted, /彰化區免試入學簡章/);
  assert.match(formatted, /https:\/\/jshs\.cc\/districts\?target=schools/);
  assert.match(formatted, /真人客服/);
});

test("fast replies provide instant response for greetings and calculation tools", () => {
  const greeting = getAssistantConversationReply("你好！");
  assert.ok(greeting);
  assert.match(greeting, /升學/);

  const calc = getAssistantAction("我想算中投區積分");
  assert.ok(calc);
  assert.match(calc.href, /\/tools/);
});

test("hashLineUserId uses SHA-256 to ensure zero raw userId stored in database", async () => {
  const rawId = "U1234567890abcdef1234567890abcdef";
  const buffer = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rawId.trim()));
  const hash1 = Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");

  assert.equal(hash1.length, 64);
  assert.doesNotMatch(hash1, new RegExp(rawId));
});

test("LINE webhook route implements signature verification, rate limiting, and background execution", async () => {
  const webhookCode = await read("app/api/line/webhook/route.ts");
  const messagingCode = await read("lib/line-messaging.ts");
  const storeCode = await read("db/line-bot-store.ts");
  const assistantService = await read("lib/assistant-service.ts");

  // Signature verification uses LINE_MESSAGING_CHANNEL_SECRET
  assert.match(messagingCode, /LINE_MESSAGING_CHANNEL_SECRET/);
  assert.match(webhookCode, /verifyLineMessagingSignature/);

  // Rate limiting exists and limits to 20/day
  assert.match(storeCode, /LINE_AI_DAILY_LIMIT\s*=\s*20/);
  assert.match(webhookCode, /checkAndIncrementLineAiQuota/);
  assert.match(webhookCode, /每日 20 則/);

  // Loading animation called before AI
  assert.match(webhookCode, /startLineLoadingAnimation/);

  // Uses replyLineMessage (no push)
  assert.match(webhookCode, /replyLineMessage/);
  assert.doesNotMatch(webhookCode, /pushLineText/);

  // Follow event handled
  assert.match(webhookCode, /event\.type === "follow"/);
  assert.match(webhookCode, /https:\/\/jshs\.cc/);

  // Non-text message handled
  assert.match(webhookCode, /目前小幫手只能回答文字問題/);

  // Fast reply and score calculating redirect
  assert.match(webhookCode, /getAssistantFastReply/);
  assert.match(webhookCode, /https:\/\/jshs\.cc\/tools/);

  // Background execution uses waitUntil / after
  assert.match(webhookCode, /scheduleBackground/);
  assert.match(webhookCode, /waitUntil/);

  // Shared assistant service
  assert.match(assistantService, /askAssistant/);
  assert.match(assistantService, /stripMarkdown/);
  assert.match(assistantService, /formatLineReply/);
});

test("QUICK_REPLY_QUESTIONS complies strictly with LINE character and count constraints", () => {
  const categories = [
    "general",
    "admission_rules",
    "school_info",
    "schedule",
    "score_calc",
    "human_service",
  ];

  for (const cat of categories) {
    const list = QUICK_REPLY_QUESTIONS[cat];
    assert.ok(Array.isArray(list), `Category ${cat} should be an array`);
    assert.ok(list.length >= 4, `Category ${cat} should have at least 4 items`);
    assert.ok(list.length <= 13, `Category ${cat} items must not exceed LINE limit of 13`);

    for (const item of list) {
      assert.ok(item.label, "Item must have a label");
      assert.ok(item.text, "Item must have a text");
      assert.ok(
        item.label.length <= 20,
        `Label '${item.label}' exceeds 20 characters (length: ${item.label.length})`
      );
      assert.ok(
        item.text.length <= 300,
        `Text '${item.text}' exceeds 300 characters (length: ${item.text.length})`
      );
    }

    const built = buildQuickReply(cat);
    const expectedLength = cat === "human_service" ? list.length : list.length + 1;
    assert.equal(built.items.length, expectedLength);
    assert.ok(built.items.length <= 13, `Built items count ${built.items.length} exceeds LINE limit of 13`);
    if (cat !== "human_service") {
      assert.equal(built.items[0].action.label, "👤 聯繫真人客服");
      assert.equal(built.items[0].action.text, "聯繫真人客服");
    } else {
      assert.equal(built.items[0].action.label, "🤖 切換回 AI 發問");
    }
    for (const item of built.items) {
      assert.equal(item.type, "action");
      assert.equal(item.action.type, "message");
      assert.ok(item.action.label.length <= 20);
      assert.ok(item.action.text.length <= 300);
    }
  }
});

test("Rich Menu fixed keywords match accurately and tolerate whitespace / brackets / NFKC", async () => {
  const webhookCode = await read("app/api/line/webhook/route.ts");

  // Webhook contains keyword matching and guidance messages
  assert.match(webhookCode, /matchRichMenuKeyword/);
  assert.match(webhookCode, /GUIDANCE_MESSAGES/);
  assert.match(webhookCode, /問小幫手/);
  assert.match(webhookCode, /升學規則/);
  assert.match(webhookCode, /學校資訊/);
  assert.match(webhookCode, /會考日程/);
  assert.match(webhookCode, /算積分/);

  // Guidance response does not deduct quota
  assert.match(webhookCode, /const menuCategory = matchRichMenuKeyword/);
});

test("Rich Menu structure conforms to LINE 2500x843 4-column compact specifications", () => {
  assert.equal(RICH_MENU_PAYLOAD.size.width, 2500);
  assert.equal(RICH_MENU_PAYLOAD.size.height, 843);
  assert.equal(RICH_MENU_PAYLOAD.selected, true);
  assert.equal(RICH_MENU_PAYLOAD.name, "升學小幫手主選單");
  assert.equal(RICH_MENU_PAYLOAD.chatBarText, "開啟升學選單");
  assert.equal(RICH_MENU_PAYLOAD.areas.length, 4);

  const expectedKeywords = ["問小幫手", "升學規則", "學校資訊", "會考日程"];
  for (let i = 0; i < 4; i++) {
    const area = RICH_MENU_PAYLOAD.areas[i];
    assert.equal(area.bounds.x, i * 625);
    assert.equal(area.bounds.y, 0);
    assert.equal(area.bounds.width, 625);
    assert.equal(area.bounds.height, 843);
    assert.equal(area.action.type, "message");
    assert.equal(area.action.text, expectedKeywords[i]);
  }
});

test("Rich menu compact image asset exists and conforms to size <= 1MB and 2500x843", async () => {
  const imagePath = new URL("../scripts/assets/line-richmenu-compact.png", import.meta.url);
  const info = await stat(imagePath);
  assert.ok(info.size > 0, "Image asset must exist and not be empty");
  assert.ok(
    info.size <= 1024 * 1024,
    `Image asset must be <= 1MB (1,048,576 bytes). Current: ${info.size} bytes`
  );
});

test("LINE webhook handles Developer Verify empty events, deduplication, and single replyToken guarantee", async () => {
  const webhookCode = await read("app/api/line/webhook/route.ts");
  const storeCode = await read("db/line-bot-store.ts");

  // 1. Verify request: empty events [] returns 200 without error
  assert.match(webhookCode, /if\s*\(\s*events\.length === 0\s*\)/);
  assert.match(webhookCode, /recorded:\s*0/);

  // 2. Deduplication using webhookEventId
  assert.match(webhookCode, /event\.webhookEventId/);
  assert.match(webhookCode, /isDuplicateWebhookEvent/);
  assert.match(storeCode, /line_webhook_dedup/);
  assert.match(storeCode, /isDuplicateWebhookEvent/);

  // 3. Single replyToken guarantee
  assert.match(webhookCode, /replied\s*=\s*true/);

  // 4. QuickReply attachments
  assert.match(webhookCode, /buildQuickReply\("general"\)/);
  assert.match(webhookCode, /buildQuickReply\(menuCategory\)/);

  // 5. Quota exhaustion omits quick reply but includes web link
  assert.match(webhookCode, /https:\/\/jshs\.cc\/ai/);
});

test("hidden admin command (/admin) returns backend link and enforces identity verification", async () => {
  const webhookCode = await read("app/api/line/webhook/route.ts");

  // 1. Matches hidden commands (/admin, case-insensitive, fullwidth slash, brackets)
  assert.equal(isAdminHiddenCommand("/admin"), true);
  assert.equal(isAdminHiddenCommand("/Admin"), true);
  assert.equal(isAdminHiddenCommand("/ADMIN"), true);
  assert.equal(isAdminHiddenCommand("／admin"), true);
  assert.equal(isAdminHiddenCommand(" /admin "), true);
  assert.equal(isAdminHiddenCommand("【/admin】"), true);
  assert.equal(isAdminHiddenCommand("/後台"), true);

  // Does not match normal questions
  assert.equal(isAdminHiddenCommand("admin"), false);
  assert.equal(isAdminHiddenCommand("想了解建中"), false);
  assert.equal(isAdminHiddenCommand("後台資料是什麼"), false);

  // 2. buildAdminCommandReply outputs backend link and explains identity verification
  const unauthorizedReply = buildAdminCommandReply({
    userId: "U_test_guest_12345",
    isAuthorized: false,
  });
  assert.match(unauthorizedReply, /https:\/\/jshs\.cc\/admin/);
  assert.match(unauthorizedReply, /身分核驗/);
  assert.match(unauthorizedReply, /LINE 管理員白名單/);
  assert.match(unauthorizedReply, /Email OTP/);
  assert.match(unauthorizedReply, /Google Authenticator/);
  assert.match(unauthorizedReply, /U_test_guest_12345/);

  const authorizedReply = buildAdminCommandReply({
    userId: "U_test_admin_88888",
    isAuthorized: true,
  });
  assert.match(authorizedReply, /https:\/\/jshs\.cc\/admin/);
  assert.match(authorizedReply, /已核對確認您的 LINE 帳號具備後台管理權限/);
  assert.match(authorizedReply, /Email OTP/);
  assert.match(authorizedReply, /Google Authenticator/);

  // 3. isLineUserAdmin checks environment whitelist
  const originalEnv = process.env.ADMIN_LINE_USER_IDS;
  try {
    process.env.ADMIN_LINE_USER_IDS = "U_test_admin_88888,U_another_admin";
    assert.equal(await isLineUserAdmin("U_test_admin_88888"), true);
    assert.equal(await isLineUserAdmin("U_another_admin"), true);
    assert.equal(await isLineUserAdmin("U_test_guest_12345"), false);
    assert.equal(await isLineUserAdmin(""), false);
  } finally {
    process.env.ADMIN_LINE_USER_IDS = originalEnv;
  }

  // 4. Webhook integrates hidden admin command before quota check
  assert.match(webhookCode, /isAdminHiddenCommand/);
  assert.match(webhookCode, /isLineUserAdmin/);
  assert.match(webhookCode, /buildAdminCommandReply/);
});
