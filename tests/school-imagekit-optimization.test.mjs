import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { formatImageKitThumbnail, DEFAULT_IMAGEKIT_THUMBNAIL_PARAMS } from "../lib/imagekit-url.ts";
import { getAllSchoolsSearchIndex, getSchoolSearchIndex } from "../lib/school-search-index.ts";

const root = process.cwd();

test("ImageKit 即時縮圖轉換函式 formatImageKitThumbnail 規範驗證", () => {
  // 1. 基本 ImageKit 網址：自動注入縮圖與 WebP 轉換參數
  const rawUrl = "https://ik.imagekit.io/jshs/schools/353301/campus.jpg";
  const transformed = formatImageKitThumbnail(rawUrl);
  assert.equal(
    transformed,
    `https://ik.imagekit.io/jshs/schools/353301/campus.jpg?tr=${DEFAULT_IMAGEKIT_THUMBNAIL_PARAMS}`,
    "ImageKit 網址必須自動附加正確的縮圖與壓縮轉換參數"
  );
  assert.match(transformed, /tr=w-540,h-340,c-maintain_ratio,f-auto,q-80/);

  // 2. 包含既有 query 參數的 ImageKit 網址：妥善附加 tr 參數而不破壞既有參數
  const queryUrl = "https://ik.imagekit.io/jshs/schools/193302/gate.png?version=2";
  const transformedQuery = formatImageKitThumbnail(queryUrl);
  assert.match(transformedQuery, /version=2/);
  assert.match(transformedQuery, /tr=w-540,h-340,c-maintain_ratio,f-auto,q-80/);

  // 3. 已有 tr 參數的 ImageKit 網址：不重複附加
  const alreadyTransformed = "https://ik.imagekit.io/jshs/schools/193302/gate.png?tr=w-200,h-200";
  assert.equal(formatImageKitThumbnail(alreadyTransformed), alreadyTransformed);

  const pathTransformed = "https://ik.imagekit.io/jshs/tr:w-300,h-200/schools/193302/gate.png";
  assert.equal(formatImageKitThumbnail(pathTransformed), pathTransformed);

  // 4. 非 ImageKit 網址（如 Wikimedia Commons 或本地路徑）：保持原貌不更動
  const wikiUrl = "https://upload.wikimedia.org/wikipedia/commons/9/9d/sample.jpg";
  assert.equal(formatImageKitThumbnail(wikiUrl), wikiUrl);

  const localPath = "/media/schools/353301.jpg";
  assert.equal(formatImageKitThumbnail(localPath), localPath);

  // 5. 空值或無效值安全處理
  assert.equal(formatImageKitThumbnail(""), "");
  assert.equal(formatImageKitThumbnail(null), "");
  assert.equal(formatImageKitThumbnail(undefined), "");
});

test("找學校頁面（school-explorer.tsx）前端記憶體快取與 coverImage 優先機制", async () => {
  const explorerContent = await readFile(resolve(root, "components/school-explorer.tsx"), "utf8");

  // 1. 包含前端全域記憶體快取 imageMemoryCache
  assert.match(
    explorerContent,
    /const imageMemoryCache = new Map<string, string>\(\)/,
    "必須定義全域 imageMemoryCache 避免重複發送圖片請求"
  );

  // 2. SchoolCardImage 支援 coverImage 參數
  assert.match(
    explorerContent,
    /coverImage\?: string/,
    "SchoolCardImage 屬性必須接受 coverImage 欄位"
  );

  // 3. 若有 coverImage 則優先使用，不發送 /api/school-image 請求
  assert.match(
    explorerContent,
    /resolvedPropImage/,
    "必須對傳入之 coverImage 進行預先解析"
  );
  assert.match(
    explorerContent,
    /imageMemoryCache\.set\(code, resolvedPropImage\)/,
    "預編譯之圖片網址必須直接寫入 imageMemoryCache"
  );

  // 4. 卡片傳入 school.coverImage
  assert.match(
    explorerContent,
    /<SchoolCardImage[^>]*coverImage=\{school\.coverImage\}/,
    "SchoolCard 必須將 school.coverImage 傳遞給 SchoolCardImage"
  );
});

test("後端 /api/school-image API 快取標頭最佳化與縮圖轉換", async () => {
  const routeContent = await readFile(resolve(root, "app/api/school-image/route.ts"), "utf8");

  // 1. 強化 Cache-Control 標頭
  assert.match(
    routeContent,
    /cache-control":\s*"public,\s*max-age=86400,\s*s-maxage=604800,\s*stale-while-revalidate=86400"/,
    "後端 API 必須設置強化 CDN 與瀏覽器快取標頭 (max-age=86400, s-maxage=604800, stale-while-revalidate=86400)"
  );

  // 2. 回傳 coverImage 時調用 formatImageKitThumbnail 縮圖最佳化
  assert.match(
    routeContent,
    /formatImageKitThumbnail/,
    "後端 API 必須使用 formatImageKitThumbnail 轉換封面網址"
  );
});

test("學校搜尋索引中包含預編譯之 coverImage 欄位", () => {
  const allSchools = getAllSchoolsSearchIndex();
  const baseSchools = getSchoolSearchIndex();

  // 驗證已建檔相片的代表性名校具備預編譯 coverImage（如建中、北一女、中一中、南一中等）
  const testSampleCodes = ["353301", "353303", "193302", "210305"];
  for (const code of testSampleCodes) {
    const school = allSchools.find((s) => s.code === code) || baseSchools.find((s) => s.code === code);
    assert.ok(school, `學校代碼 ${code} 必須存在於搜尋索引中`);
    assert.ok(
      typeof school.coverImage === "string" && school.coverImage.length > 0,
      `學校 ${school.name} (${code}) 必須具備預編譯 coverImage 欄位以達成 0 毫秒秒開`
    );
  }
});
