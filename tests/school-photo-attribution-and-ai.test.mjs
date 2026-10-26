import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  evaluateLicense,
  buildWikipediaQueries,
  cleanHtmlText,
} from "../lib/wikipedia-media.ts";

const root = process.cwd();

test("授權規則精準判讀：允許 CC BY, CC BY-SA, CC0, PD；拒絕 NC, ND, Fair use；缺失者列為待確認", () => {
  // 1. 允許的自由商業授權 (Eligible) - CC BY/CC BY-SA 需附帶作者姓名
  const ccBySa4 = evaluateLicense("CC BY-SA 4.0", "Solomon203", "https://creativecommons.org/licenses/by-sa/4.0");
  assert.equal(ccBySa4.status, "eligible");
  assert.equal(ccBySa4.group, "cc-by-sa");

  const ccBy3 = evaluateLicense("cc-by-3.0", "UserA", "");
  assert.equal(ccBy3.status, "eligible");
  assert.equal(ccBy3.group, "cc-by");

  // CC0 / PD 無需署名亦可自由發布
  const cc0 = evaluateLicense("CC0 1.0 Universal", "", "https://creativecommons.org/publicdomain/zero/1.0/");
  assert.equal(cc0.status, "eligible");
  assert.equal(cc0.group, "cc0-pd");

  const pd = evaluateLicense("Public Domain", "", "");
  assert.equal(pd.status, "eligible");
  assert.equal(pd.group, "cc0-pd");

  // 2. 明確禁止的不相容授權 (Ineligible)
  const nc = evaluateLicense("CC BY-NC-SA 4.0", "UserB", "");
  assert.equal(nc.status, "ineligible");
  assert.equal(nc.group, "ineligible");
  assert.match(nc.reason, /非商業/);

  const nd = evaluateLicense("CC BY-ND 3.0", "UserC", "");
  assert.equal(nd.status, "ineligible");
  assert.equal(nd.group, "ineligible");
  assert.match(nd.reason, /禁止改作/);

  const fairUse = evaluateLicense("fairuse", "Owner", "");
  assert.equal(fairUse.status, "ineligible");
  assert.equal(fairUse.group, "ineligible");
  assert.match(fairUse.reason, /合理使用/);

  // 3. 缺少或未知授權或缺少作者署名 (Pending - 絕不虛構 CC 標示)
  const emptyLicense = evaluateLicense("", "", "");
  assert.equal(emptyLicense.status, "pending");
  assert.equal(emptyLicense.group, "pending");
  assert.match(emptyLicense.reason, /待確認/);

  const missingAuthor = evaluateLicense("CC BY-SA 4.0", "", "");
  assert.equal(missingAuthor.status, "pending");
  assert.match(missingAuthor.reason, /缺乏明確作者署名/);
});

test("維基百科關鍵字展開與歧義/負面事件排除機制", () => {
  // 建中
  const qJianzhong = buildWikipediaQueries("市立建國中學", "臺北市");
  assert.ok(qJianzhong.includes("臺北市立建國高級中學"));

  // 北一女
  const qBeiyi = buildWikipediaQueries("市立北一女中", "臺北市");
  assert.ok(qBeiyi.includes("臺北市立第一女子高級中學"));

  // 師大附中
  const qFuzhong = buildWikipediaQueries("國立師大附中", "臺北市");
  assert.ok(qFuzhong.includes("國立臺灣師範大學附屬高級中學"));

  // 板中
  const qBanciao = buildWikipediaQueries("市立板橋高中", "新北市");
  assert.ok(qBanciao.includes("新北市立板橋高級中學"));

  // 武陵
  const qWuling = buildWikipediaQueries("市立武陵高中", "桃園市");
  assert.ok(qWuling.some((q) => q.includes("武陵高級中學")));

  // 豐原高商（含進修部）- 自動清除附設進修部後綴
  const qFengshang = buildWikipediaQueries("臺中市立豐原商業高級中等學校（含進修部）", "臺中市");
  assert.ok(qFengshang.some((q) => !q.includes("含進修部") && q.includes("豐原商業高級中等學校")));
});

test("HTML 作者與描述過濾器 cleanHtmlText 正確移除超連結標籤並保留純文字", () => {
  const rawHtmlAuthor = '<a href="//commons.wikimedia.org/wiki/User:Solomon203" title="User:Solomon203">Solomon203</a>';
  assert.equal(cleanHtmlText(rawHtmlAuthor), "Solomon203");

  const rawEntity = "Photo by &quot;Taipei Walker&quot; &amp; friends";
  assert.equal(cleanHtmlText(rawEntity), 'Photo by "Taipei Walker" & friends');
});

test("資料庫 Schema 與 Store 完整保存 12 項相片來源及授權欄位", async () => {
  const storeCode = await readFile(resolve(root, "db/school-media-store.ts"), "utf8");
  const migrationSql = await readFile(resolve(root, "db/migrations/community/0001_community.sql"), "utf8");

  const expectedFields = [
    "source_type",
    "source_article_url",
    "source_file_page_url",
    "source_image_url",
    "author_name",
    "license_name",
    "license_url",
    "attribution_text",
    "modification_notes",
    "verification_status",
    "publication_status",
    "verified_at",
  ];

  for (const field of expectedFields) {
    assert.ok(storeCode.includes(field), `school-media-store.ts 必須支援欄位: ${field}`);
    assert.ok(migrationSql.includes(field), `0001_community.sql 必須包含資料庫欄位: ${field}`);
  }
});

test("前台學校詳情頁照片來源與授權組件保持 Apple HIG 低干擾風格且不虛構授權", async () => {
  const attributionComponent = await readFile(resolve(root, "components/school-media-attribution.tsx"), "utf8");
  const detailClient = await readFile(resolve(root, "components/school-detail-client.tsx"), "utf8");

  // 1. 組件包含於詳情頁最底部
  assert.ok(detailClient.includes("<SchoolMediaAttribution"), "詳情頁客戶端必須引入 SchoolMediaAttribution 組件");
  assert.ok(detailClient.includes('title="照片來源與授權"'), "詳情頁必須包含清晰的『照片來源與授權』區塊");

  // 2. 授權來源包含原作者、原始頁面、授權條款連結與修改說明
  assert.ok(attributionComponent.includes("authorName"), "必須支援顯示作者名稱欄位");
  assert.ok(attributionComponent.includes("sourceFilePageUrl"), "必須提供原始檔案說明頁連結");
  assert.ok(attributionComponent.includes("licenseUrl"), "必須提供官方授權條款連結");
  assert.ok(attributionComponent.includes("modificationNotes"), "必須支援修改說明展示");

  // 3. 待確認或無相片時，不可虛構 CC 標示
  assert.ok(attributionComponent.includes("授權校核中"), "待確認狀態應明確提示校核中，不偽造 CC");
  assert.ok(attributionComponent.includes("向量海報展示中"), "未收錄實景照片時說明以教育向量海報呈現");
});

test("後台支援 AI 維基百科搜尋與人工上傳之完整工作流", async () => {
  const searchApi = await readFile(resolve(root, "app/api/admin/school-media/wikipedia-search/route.ts"), "utf8");
  const mediaApi = await readFile(resolve(root, "app/api/admin/school-media/route.ts"), "utf8");
  const aiSearchComponent = await readFile(resolve(root, "components/admin-ai-media-search.tsx"), "utf8");
  const imagekitManager = await readFile(resolve(root, "components/admin-imagekit-manager.tsx"), "utf8");

  // 1. 維基百科搜尋 API 支援單校與批次
  assert.ok(searchApi.includes("searchWikipediaSchoolPhotos"), "搜尋 API 需調用 searchWikipediaSchoolPhotos");
  assert.ok(searchApi.includes("schoolCodes"), "搜尋 API 支援多校批次搜尋");

  // 2. 媒體 API 支援 import-wikipedia-photo 動作與人工上傳授權欄位
  assert.ok(mediaApi.includes("import-wikipedia-photo"), "API 必須支援一鍵從維基百科匯入照片");
  assert.ok(mediaApi.includes("source_file_page_url"), "API 必須保存 source_file_page_url");

  // 3. 後台介面具備 AI 搜尋與人工上傳三模式切換
  assert.ok(imagekitManager.includes("activeTab"), "ImageKit 管理器具備分頁/模式切換");
  assert.ok(imagekitManager.includes("AI 搜尋維基百科照片"), "介面具備 AI 搜尋學校照片操作入口");
  assert.ok(aiSearchComponent.includes("handleImportPhoto"), "AI 搜尋介面具備匯入/核准發布工作流程");
});

test("發布與 CC 授權資料具備專屬 GitHub CSV（data/school_photos.csv），支援雙向綁定與 GitHub 線上編輯", async () => {
  const { SCHOOL_PHOTOS_SLOT } = await import("../lib/csv-data-registry.ts");
  const photosCsv = await readFile(resolve(root, "data/school_photos.csv"), "utf8");
  const photosJson = JSON.parse(await readFile(resolve(root, "content/schools/generated/school-photos.json"), "utf8"));
  const mediaApi = await readFile(resolve(root, "app/api/admin/school-media/route.ts"), "utf8");
  const imageApi = await readFile(resolve(root, "app/api/school-image/route.ts"), "utf8");
  const managerComponent = await readFile(resolve(root, "components/admin-imagekit-manager.tsx"), "utf8");

  // 1. data/school_photos.csv 存在且包含完整 CC 授權與相片中繼資料欄位
  assert.ok(photosCsv.includes("school_code,school_name,image_url"), "CSV 必須包含學校與照片欄位");
  assert.ok(photosCsv.includes("author_name,license_name,license_url"), "CSV 必須包含 CC 授權與作者欄位");

  // 2. 編譯產物 content/schools/generated/school-photos.json 正常產出
  assert.ok(photosJson.map && Object.keys(photosJson.map).length > 0, "編譯 JSON 需包含 map 查找表");
  assert.ok(photosJson.map["353301"], "必須收錄建國中學校園實景照片");
  assert.equal(photosJson.map["353301"].authorName, "Yu tptw");
  assert.equal(photosJson.map["353301"].licenseName, "CC BY-SA 4.0");

  // 3. 後台插槽登記直接指向 GitHub main 分支
  assert.equal(
    SCHOOL_PHOTOS_SLOT.githubEditUrl,
    "https://github.com/hsuray420/jshs/edit/main/data/school_photos.csv",
    "後台按鈕必須直接指向 GitHub main 分支編輯頁面"
  );

  // 4. 前台讀取 API 具備 CSV 回退綁定
  assert.ok(imageApi.includes("schoolPhotosData"), "學校圖片 API 必須引入編譯後之學校相片 JSON");
  assert.ok(imageApi.includes("csvRecord"), "若 D1 無覆蓋資料，必須讀取 CSV 中繼資料");

  // 5. 後台發布動作同步寫入 CSV
  assert.ok(mediaApi.includes("syncSchoolPhotoToCsv"), "發布照片時必須調用 syncSchoolPhotoToCsv 同步寫入 CSV");
  assert.ok(mediaApi.includes("removeSchoolPhotoFromCsv"), "移除照片時必須調用 removeSchoolPhotoFromCsv 保持同步");

  // 6. 後台介面具備前往 GitHub 編輯 CC 授權 CSV 按鈕
  assert.ok(managerComponent.includes("前往 GitHub 編輯 CC 授權 CSV ↗"), "管理介面必須包含前往 GitHub 編輯按鈕");
});

test("AI 搜尋與後台管理支援全臺 15 就學區（修正僅能改基北區之限制）", async () => {
  const { getAllSchoolsSearchIndex, getRawAllSchoolsSearchIndex, getSchoolSearchEntryByCode } = await import("../lib/school-search-index.ts");
  const adminSchools = JSON.parse(await readFile(resolve(root, "content/schools/generated/admin-schools.json"), "utf8"));
  const aiSearchComponent = await readFile(resolve(root, "components/admin-ai-media-search.tsx"), "utf8");
  const searchApi = await readFile(resolve(root, "app/api/admin/school-media/wikipedia-search/route.ts"), "utf8");
  const mediaApi = await readFile(resolve(root, "app/api/admin/school-media/route.ts"), "utf8");

  // 1. 全臺 15 區 545 所學校均在搜尋索引與 admin-schools 中
  assert.equal(adminSchools.length, 545, "admin-schools 必須完整收錄全臺 15 區共 545 所學校");
  assert.equal(getRawAllSchoolsSearchIndex().length, 545, "getRawAllSchoolsSearchIndex 必須包含 545 所學校");
  assert.equal(getAllSchoolsSearchIndex().length, 488, "getAllSchoolsSearchIndex 統整進修部後為 488 所學校");

  // 2. 驗證非基北區之代表性學校均能正確被解析（跨中投、彰化、雲林、臺南、宜蘭等）
  const testSampleCodes = [
    { code: "193302", district: "ct", name: "臺中一中" },
    { code: "070307", district: "changhua", name: "彰化高中" },
    { code: "090305", district: "yunlin", name: "斗六高中" },
    { code: "210305", district: "tainan", name: "臺南一中" },
    { code: "020301", district: "ilan", name: "宜蘭高中" },
  ];

  for (const sample of testSampleCodes) {
    const entry = getSchoolSearchEntryByCode(sample.code);
    assert.ok(entry, `學校 ${sample.name} (${sample.code}) 必須能被 getSchoolSearchEntryByCode 解析`);
    const inAdmin = adminSchools.find((s) => s.code === sample.code);
    assert.ok(inAdmin, `學校 ${sample.name} (${sample.code}) 必須存在於 admin-schools.json`);
  }

  // 3. 檢查後台 AI 搜尋介面已移除截斷，並使用全臺 15 區標籤 DISTRICT_TABS
  assert.ok(aiSearchComponent.includes("DISTRICT_TABS"), "AI 搜尋介面必須採用 15 區 DISTRICT_TABS");
  assert.ok(!aiSearchComponent.includes("selectableSchools.slice(0, 90)"), "AI 搜尋介面不得強制截斷在 90 所（避免全被基北區占滿）");
  assert.ok(aiSearchComponent.includes("setDistrictFilter"), "必須支援就學區切換篩選");

  // 4. 後端搜尋與發布 API 必須支援全臺 15 區之學校代碼（不限於基北區或已啟用區）
  assert.ok(searchApi.includes("adminSchoolsData") || searchApi.includes("getAllSchoolsSearchIndex"), "維基搜尋 API 必須涵蓋全臺 15 區所有學校");
  assert.ok(mediaApi.includes("adminSchoolsData") || mediaApi.includes("getAllSchoolsSearchIndex"), "媒體發布 API 必須涵蓋全臺 15 區所有學校");
});

test("學校詳情封面滿版展示、後台支援 JPEG 與剪貼簿貼上、勘誤回報專頁與 AI 逐校審核流程", async () => {
  const css = await readFile(resolve(root, "components/schools-v2.css"), "utf8");
  const aiSearchComponent = await readFile(resolve(root, "components/admin-ai-media-search.tsx"), "utf8");
  const imagekitManager = await readFile(resolve(root, "components/admin-imagekit-manager.tsx"), "utf8");
  const reportPage = await readFile(resolve(root, "app/admin/data/reports/page.tsx"), "utf8");
  const mediaRoute = await readFile(resolve(root, "app/api/admin/school-media/route.ts"), "utf8");

  // 1. 學校詳情頁封面照片必須 100% 滿版填滿 hero 卡片，避免縮小擠在左上角
  assert.ok(css.includes(".sv-detail-hero-media .sv-school-media-image"), "CSS 必須具備詳情頁封面照片規則");
  assert.ok(css.includes("object-fit: cover !important"), "封面圖片必須強制以 cover 滿版裁切填滿");
  assert.ok(css.includes("z-index: 5 !important"), "文字與操作按鈕遮罩必須置於上層");

  // 2. 後台支援 JPEG/JPG 與剪貼簿直接貼上圖片（Cmd/Ctrl + V）
  assert.ok(mediaRoute.includes("image/jpg") || mediaRoute.includes("jpe?g"), "API 必須明確支援 JPEG / JPG");
  assert.ok(imagekitManager.includes("handlePaste"), "ImageKit 管理器必須支援剪貼簿貼上監聽");
  assert.ok(aiSearchComponent.includes("handlePaste"), "AI 搜尋介面必須支援剪貼簿貼上監聽");

  // 3. 上方使用者勘誤回報專頁已建立，避免 404 報錯
  assert.ok(reportPage.includes("AdminDataReportsPage"), "必須提供獨立的使用者勘誤回報頁面");
  assert.ok(reportPage.includes("listPendingDataReports"), "頁面必須載入 D1 待審核回報清單");

  // 4. AI 搜尋完成後具備「查看結果」按鈕、逐校審核步進與專屬即時上傳欄位
  assert.ok(aiSearchComponent.includes("查看結果"), "搜尋完成後必須呈現「查看結果」按鈕");
  assert.ok(aiSearchComponent.includes("currentReviewIndex"), "必須具備逐校審核步進指標");
  assert.ok(aiSearchComponent.includes("直接為「") || aiSearchComponent.includes("handleInlineUpload"), "每所學校下方必須具備專屬直接上傳相片欄位");
});


