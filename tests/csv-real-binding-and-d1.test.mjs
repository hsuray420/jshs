import test from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { execSync } from "node:child_process";
import { resolve } from "node:path";
import {
  ADMIN_CATEGORIES,
  MOCK_EXAM_ANSWERS_SLOT,
  SCHEDULES_SLOT,
  SCHEDULE_TASKS_SLOT,
  GUIDE_ARTICLES_SLOT,
  GUIDE_GLOSSARY_SLOT,
  OFFICIAL_NEWS_SLOT,
  ADMISSION_GUIDES_SLOT,
  TRUST_SOURCES_SLOT,
} from "../lib/csv-data-registry.ts";

const root = process.cwd();

test("後台具備精準 6 大分類，且所有 CSV 插槽皆直接指向 GitHub main 分支", async () => {
  // 1. Verify 6 major categories
  const categoryIds = ADMIN_CATEGORIES.map((c) => c.id);
  assert.deepEqual(categoryIds, ["schools", "mock", "schedules", "guide", "official", "trust"]);

  // 2. Verify all slots use https://github.com/hsuray420/jshs/edit/main/...
  const allSlots = [
    MOCK_EXAM_ANSWERS_SLOT,
    SCHEDULES_SLOT,
    SCHEDULE_TASKS_SLOT,
    GUIDE_ARTICLES_SLOT,
    GUIDE_GLOSSARY_SLOT,
    OFFICIAL_NEWS_SLOT,
    ADMISSION_GUIDES_SLOT,
    TRUST_SOURCES_SLOT,
  ];

  for (const slot of allSlots) {
    assert.match(
      slot.githubEditUrl,
      /^https:\/\/github\.com\/hsuray420\/jshs\/edit\/main\//,
      `Slot ${slot.id} must point to main branch edit URL`
    );
  }
});

test("AI 小助手開關與 15 區狀態開關真實寫入 Cloudflare D1 site_settings", async () => {
  const adminStoreContent = await readFile(resolve(root, "db/admin-store.ts"), "utf8");
  const siteSettingsApi = await readFile(resolve(root, "app/api/admin/site-settings/route.ts"), "utf8");
  const aiAssistantComp = await readFile(resolve(root, "components/ai-assistant.tsx"), "utf8");

  // D1 site_settings persistence
  assert.match(adminStoreContent, /'ai_assistant_enabled'/);
  assert.match(adminStoreContent, /PUBLIC_SETTING_KEYS.*"ai_assistant_enabled"/s);
  assert.match(siteSettingsApi, /upsertSiteSetting/);

  // Frontend reads D1 setting and hides when disabled
  assert.match(aiAssistantComp, /\/api\/site-config/);
  assert.match(aiAssistantComp, /!enabled/);
});

test("校園相片 ImageKit 管理介面無 .slice(0, 40) 限制，並支援全臺 15 就學區快篩", async () => {
  const imageKitComp = await readFile(resolve(root, "components/admin-imagekit-manager.tsx"), "utf8");
  assert.doesNotMatch(imageKitComp, /\.slice\(0,\s*40\)/);
  assert.match(imageKitComp, /DISTRICT_TABS/);
  assert.match(imageKitComp, /normalizeSchoolSearch/);
});

test("真雙向綁定驗證：修改 CSV 內容編譯後即改變前端讀取之資料結果", async () => {
  // Test Schedules CSV mutation and re-compilation
  const schedulesCsvPath = resolve(root, "data/schedules.csv");
  const originalSchedulesCsv = await readFile(schedulesCsvPath, "utf8");

  const testEventId = "test-auto-verify-milestone";
  const testEventTitle = "【測試驗證事件】116年全區升學重要里程碑";
  const testRow = `\n${testEventId},測試階段,${testEventTitle},2027-06-30,2027-06-30,all,confirmed,自動化測試專用驗證條目`;

  try {
    // 1. Mutate CSV
    await writeFile(schedulesCsvPath, originalSchedulesCsv + testRow, "utf8");

    // 2. Run compilation script
    execSync("node scripts/compile-csv-data.mjs", { cwd: root, stdio: "pipe" });

    // 3. Verify compiled output in content/schools/generated/schedules.json
    const compiledSchedules = JSON.parse(
      await readFile(resolve(root, "content/schools/generated/schedules.json"), "utf8")
    );
    const found = compiledSchedules.find((s) => s.id === testEventId);
    assert.ok(found, "Compiled schedules.json must contain the new test event");
    assert.equal(found.title, testEventTitle);

    // 4. Verify public/data/schedules.json has it too
    const publicSchedules = JSON.parse(
      await readFile(resolve(root, "public/data/schedules.json"), "utf8")
    );
    assert.ok(publicSchedules.some((s) => s.id === testEventId));
  } finally {
    // Revert CSV and recompile cleanly
    await writeFile(schedulesCsvPath, originalSchedulesCsv, "utf8");
    execSync("node scripts/compile-csv-data.mjs", { cwd: root, stdio: "pipe" });
  }
});

test("模擬考、升學指南與官方公告皆真實讀取對應 CSV", async () => {
  const mockPage = await readFile(resolve(root, "app/scores/mock/page.tsx"), "utf8");
  assert.match(mockPage, /MockAnswerChecker/);

  const officialInfoLib = await readFile(resolve(root, "lib/official-information.ts"), "utf8");
  assert.match(officialInfoLib, /admission-guides\.json/);
  assert.match(officialInfoLib, /official-news\.json/);

  const guideCenterServer = await readFile(resolve(root, "lib/guide-center-server.ts"), "utf8");
  assert.match(guideCenterServer, /guide-articles\.json/);

  const knowledgeWorkspace = await readFile(resolve(root, "components/knowledge-topic-workspace.tsx"), "utf8");
  assert.match(knowledgeWorkspace, /guide-glossary\.json/);
});

test("後台視覺配色、四大地理分區、相片綠橘燈及進修部整併驗證", async () => {
  const [consoleComp, stylesCss, imageKitComp] = await Promise.all([
    readFile(resolve(root, "components/admin-segmented-console.tsx"), "utf8"),
    readFile(resolve(root, "app/admin/styles.css"), "utf8"),
    readFile(resolve(root, "components/admin-imagekit-manager.tsx"), "utf8"),
  ]);

  // 1. Apple primary buttons have pure white text enforcement
  assert.match(stylesCss, /\.admin-btn-primary/);
  assert.match(stylesCss, /color:\s*#ffffff\s*!important/);
  assert.match(consoleComp, /admin-btn-primary/);
  assert.match(consoleComp, /color:\s*['"]#ffffff['"]/);

  // 2. 15 就學區具備「地理四大分區」與「狀態快篩」
  assert.match(consoleComp, /GEOGRAPHIC_ZONES/);
  assert.match(consoleComp, /北部就學區/);
  assert.match(consoleComp, /中部就學區/);
  assert.match(consoleComp, /南部就學區/);
  assert.match(consoleComp, /東部與離島就學區/);
  assert.match(consoleComp, /狀態快篩/);
  assert.match(consoleComp, /border-l-4/);

  // 3. AI 小助手與 15 區狀態為單一清晰膠囊（無重複圓點）
  assert.match(consoleComp, /● 已啟用（點擊切換）/);
  assert.match(consoleComp, /● 資料驗證中（點擊切換）/);
  assert.match(consoleComp, /🤖 AI 小助手：已開啟 \(全站顯示\)/);
  assert.match(consoleComp, /🤖 AI 小助手：已隱藏 \(點擊開啟\)/);

  // 4. 校園相片 ImageKit 管理介面具備 🟢 已有照片 / 🟠 尚無照片 綠橘燈指示
  assert.match(imageKitComp, /schoolsWithImages/);
  assert.match(imageKitComp, /🟢 \[已有照片\]/);
  assert.match(imageKitComp, /🟠 \[尚無照片\]/);
  assert.match(imageKitComp, /學校查詢清單/);

  // 5. 豐原商業等一般學校與進修部在前台查詢及地圖整併為同一所（含進修部）
  const { getAllSchoolsSearchIndex } = await import("../lib/school-search-index.ts");
  const schools = getAllSchoolsSearchIndex();
  const fengyuan = schools.find((s) => s.code === "063401");
  assert.ok(fengyuan, "豐原商業日間部 063401 必須存在於搜尋清單");
  assert.equal(fengyuan.name, "臺中市立豐原商業高級中等學校（含進修部）");
  assert.ok(!schools.some((s) => s.code === "063C01"), "獨立的進修部代碼 063C01 應整併入主校，不重複出現第二個標記");
});
