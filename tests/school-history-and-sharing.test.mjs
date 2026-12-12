import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("查學校選單提供查詢、歷年、分享、地圖、費用與通勤入口", async () => {
  const siteMap = JSON.parse(await read("content/site-map.json"));
  const schoolGroup = siteMap.menuGroups.find(({ label }) => label === "找學校");
  const items = schoolGroup.items;
  const labels = items.map(({ label }) => label);

  assert.ok(labels.includes("全國校科查詢"));
  assert.ok(labels.includes("歷年錄取"));
  for (const [label, href] of [
    ["學長姐分享", "/schools/alumni"],
    ["學校地圖", "/schools/map"],
    ["費用試算", "/schools/cost"],
    ["通勤比較", "/schools/commute"],
  ]) {
    assert.equal(items.find((item) => item.label === label)?.href, href);
  }
  for (const removed of ["就學區找學校", "學校詳細資料"]) {
    assert.equal(labels.includes(removed), false, `不應再有：${removed}`);
  }
});

test("全國高中職查詢提供比較與地圖的獨立入口", async () => {
  const explorer = await read("components/school-explorer.tsx");
  // The canonical explorer keeps scope/type/city filters; quota and the old
  // embedded page label remain in detail/data contracts, not this new UI.
  for (const label of ["學制", "公私立", "縣市", "清除"]) {
    assert.match(explorer, new RegExp(label));
  }
  assert.match(explorer, /schools\/compare/);
  assert.match(explorer, /schools\/map/);
});

test("歷年錄取查詢使用可稽核資料契約並分開官方與社群資料", async () => {
  const [page, history] = await Promise.all([
    read("app/schools/history/page.tsx"),
    read("components/admission-history-explorer.tsx"),
  ]);
  assert.match(page, /AdmissionHistoryExplorer/);
  assert.match(page, /AdmissionHistoryExplorer/);
  assert.match(history, /historical-records\.json/);
  assert.doesNotMatch(history, /school-directory\.json/);
  assert.match(history, /官方資料/);
  assert.match(history, /社群參考資料/);
  assert.match(history, /目前沒有找到這個年度的官方歷史資料/);
});

test("canonical school data and historical records remain separate", async () => {
  const [directory, history, generator] = await Promise.all([
    read("content/schools/generated/metadata.json").then(JSON.parse),
    read("public/it_hs/admission-history.json").then(JSON.parse),
    read("scripts/generate-school-directory.mjs"),
  ]);

  assert.equal(directory.schoolCount, 448);
  assert.equal(directory.admissionRecordCount, 495);
  assert.ok(history.schools.length > 0);
  assert.ok(history.schools.every((school) => school.sourceType === "community"));
  assert.match(generator, /generate-schools/);
  assert.doesNotMatch(generator, /admission-history\.json/);
});

test("找學校工具各自有 canonical route 與可操作頁面", async () => {
  for (const route of ["history", "map", "compare", "commute", "cost", "alumni", "groups"]) {
    await access(new URL(`../app/schools/${route}/page.tsx`, import.meta.url));
  }
  const [alumni, map, mapConfig, cost, commute, comparison] = await Promise.all([
    read("components/school-alumni-explorer.tsx"),
    read("components/school-map-explorer.tsx"),
    read("lib/school-map-config.ts"),
    read("components/school-cost-planner.tsx"),
    read("components/commute-comparison.tsx"),
    read("components/school-comparison-explorer.tsx"),
  ]);
  assert.match(alumni, /school-reviews/);
  assert.match(alumni, /學長姐分享/);
  assert.match(map, /已核對座標/);
  assert.match(mapConfig, /openstreetmap|OpenStreetMap/i);
  assert.match(map, /school\.address/);
  assert.match(cost, /費用/);
  assert.match(cost, /三年/);
  assert.match(cost, /估算/);
  assert.match(commute, /校車／專車資訊/);
  assert.match(commute, /你的路線試算/);
  assert.match(commute, /加入學校/);
  assert.match(comparison, /2 至 4/);
});

test("學校地圖使用 OpenStreetMap，並只顯示有來源的座標", async () => {
  const [map, mapConfig, route, globals, packageJson] = await Promise.all([
    read("components/school-map-explorer.tsx"),
    read("lib/school-map-config.ts"),
    read("app/api/school-geocode/route.ts"),
    read("app/globals.css"),
    read("package.json"),
  ]);
  const manifest = JSON.parse(packageJson);
  assert.ok(manifest.dependencies.leaflet);
  assert.match(map, /import\(["']leaflet["']\)/);
  assert.match(mapConfig, /tile.openstreetmap.org/);
  assert.match(map, /fitBounds/);
  assert.match(map, /setView/);
  assert.match(map, /getSchoolCoordinate/);
  assert.match(map, /未有可驗證座標/);
  assert.doesNotMatch(map, /Google 地圖開啟/);
  assert.match(map, /activeSchoolCode/);
  assert.doesNotMatch(map, /通勤時間|distance/);
  assert.doesNotMatch(route, /nominatim\.openstreetmap\.org/);
  assert.match(globals, /leaflet\/dist\/leaflet\.css/);
  assert.doesNotMatch(route, /overpass-api\.de/);
  assert.match(route, /district/);
  assert.match(route, /coordinates/);
  assert.match(route, /q/);
  assert.doesNotMatch(map, /maps.googleapis.com/);
});

test("歷年與學長姐資料保留在獨立工具，不混入全國校科查詢詳情", async () => {
  const [page, history, alumni, api, store] = await Promise.all([
    read("app/schools/[district]/[code]/page.tsx"),
    read("components/admission-history-explorer.tsx"),
    read("components/school-alumni-explorer.tsx"),
    read("app/api/school-reviews/route.ts"),
    read("db/school-review-store.ts"),
  ]);
  assert.doesNotMatch(page, /HISTORICAL REFERENCE|歷年參考|ALUMNI SHARING|學長姐分享/);
  assert.match(history, /歷年錄取資料探索/);
  assert.match(alumni, /學長姐分享/);
  assert.doesNotMatch(page, /maps\/search/);
  assert.match(api, /schoolCode/);
  assert.match(api, /listRecentSchoolReviews/);
  assert.match(api, /content/);
  assert.match(api, /sameOrigin/);
  assert.match(api, /consumeSchoolReviewRateLimit/);
  assert.match(store, /school_reviews/);
  assert.match(store, /ORDER BY created_at DESC LIMIT \?/);
});

test("歷年錄取與學長姐頁面對齊全站標準設計：拔除舊版 FeatureHero、免責彈窗與圓角控制台", async () => {
  const [historyPage, alumniPage, historyExplorer, alumniExplorer] = await Promise.all([
    read("app/schools/history/page.tsx"),
    read("app/schools/alumni/page.tsx"),
    read("components/admission-history-explorer.tsx"),
    read("components/school-alumni-explorer.tsx"),
  ]);

  // 1. 徹底移除舊版 FeatureHero
  assert.doesNotMatch(historyPage, /FeatureHero/);
  assert.doesNotMatch(alumniPage, /FeatureHero/);

  // 2. 頂部 Eyebrow 與大標
  assert.match(historyExplorer, /歷年錄取/);
  assert.match(historyExplorer, /查詢歷年錄取分數參考/);
  assert.match(alumniExplorer, /學長姐分享/);
  assert.match(alumniExplorer, /學長姐經驗與心得分享/);

  // 3. 右側按鈕與單一投稿入口（不重複投稿按鈕）
  assert.match(historyExplorer, /免責與採樣說明/);
  assert.match(historyExplorer, /投稿我的錄取成績與心得/);
  assert.match(alumniExplorer, /投稿我的錄取成績與心得/);

  // 4. 免責聲明彈窗 (Modal Dialog)
  assert.match(historyExplorer, /免試入學門檻與採樣說明/);
  assert.match(historyExplorer, /我已了解，開始查詢/);
  assert.match(historyExplorer, /sessionStorage/);

  // 5. 搜尋卡片與簡稱匹配
  assert.match(historyExplorer, /stitch-search-card/);
  assert.match(historyExplorer, /stitch-search-input-pill/);
  assert.match(historyExplorer, /二中/);
  assert.match(historyExplorer, /建中/);
  assert.match(historyExplorer, /中一中/);
  assert.match(historyExplorer, /rounded-full/);
  assert.match(alumniExplorer, /stitch-search-card/);
});

test("歷年錄取查詢與投稿彈窗修復與體驗最佳化驗證", async () => {
  const [modal, historyExplorer, scoresCsv, historicalRecords] = await Promise.all([
    read("components/school-review-modal.tsx"),
    read("components/admission-history-explorer.tsx"),
    read("data/admission_scores.csv"),
    read("public/it_hs/historical-records.json"),
  ]);

  // 1. 投稿彈窗就學區標籤比對與同步
  assert.match(modal, /schoolDistrictOptions\.find/);
  assert.match(modal, /districtLabel/);
  assert.match(modal, /setSelectedDistrict\(initialDistrict\)/);

  // 2. 歷年資料同校同科同年度合併與非 113 年度標註
  assert.match(historyExplorer, /item\.scoresByYear\[record\.schoolYear\] = `\${existing} ／ \${cleanScore}`/);
  assert.match(historyExplorer, /最新落點參考/);
  assert.match(historyExplorer, /歷年比對與走勢/);
  assert.match(historyExplorer, /primaryYear !== "113"/);

  // 3. 跨計分制走勢計算與單位分類
  assert.match(historyExplorer, /getScoreFormat/);
  assert.match(historyExplorer, /跨制紀錄/);

  // 4. 學制分類多標籤匹配與 notes 技高支援
  assert.match(historyExplorer, /recordMatchesSchoolType/);
  assert.match(historyExplorer, /【技高】/);
  assert.match(historyExplorer, /【高職】/);

  // 5. 首次進入雙層彈窗衝突解決
  assert.match(historyExplorer, /useState\(false\)/);

  // 6. 排序切換、URL 參數同步與搜尋按鈕捲動
  assert.match(historyExplorer, /依錄取門檻（高 → 低）/);
  assert.match(historyExplorer, /依學校名稱排序/);
  assert.match(historyExplorer, /resultsSectionRef\.current\?\.scrollIntoView/);
  assert.match(historyExplorer, /window\.history\.replaceState/);

  // 7. 補齊 15 區比序說明與無資料區投稿引導
  for (const d of ["yunlin", "chiayi", "pingtung", "ilan", "hualien", "taitung", "penghu", "kinmen"]) {
    assert.match(historyExplorer, new RegExp(`${d}:`));
  }
  assert.match(historyExplorer, /本區目前尚無已核對的民間回報樣本，歡迎點擊上方「投稿我的錄取成績與心得」成為本區第一位分享者！/);

  // 8. 清理中投區 CSV 備註誤植
  assert.doesNotMatch(scoresCsv, /115學年度中投區高級中等學校免試入學委員會「招生名額查詢」/);
  assert.doesNotMatch(scoresCsv, /3A2B8\+\s+作\s+文\s+4/);
  assert.match(scoresCsv, /中投區國中輔導室放榜統計與社群回報/);
  assert.match(scoresCsv, /3A2B8\+ 作文4/);
  assert.doesNotMatch(historicalRecords, /115學年度中投區高級中等學校免試入學委員會「招生名額查詢」/);
});
