import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { existsSync, readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";
import {
  REGIONAL_PHOTO_SLOTS,
  REGIONAL_COORDINATE_SLOTS,
  REGIONAL_SHARE_SLOTS,
} from "../lib/csv-data-registry.ts";

const root = process.cwd();

test("全站 15 就學區目錄結構完整具備 4 大功能獨立分槽 CSV", async () => {
  const regionsDir = resolve(root, "content/schools/regions");
  assert.ok(existsSync(regionsDir), "content/schools/regions 目錄必須存在");

  const folders = readdirSync(regionsDir).filter((f) => {
    const full = resolve(regionsDir, f);
    return statSync(full).isDirectory();
  });
  assert.equal(folders.length, 15, "必須存在 15 個就學區目錄");

  for (const folder of folders) {
    const dir = resolve(regionsDir, folder);
    const photosPath = resolve(dir, "school-photos.csv");
    const coordsPath = resolve(dir, "school-coordinates.csv");
    const sharesPath = resolve(dir, "senior-shares.csv");

    assert.ok(existsSync(photosPath), `${folder} 必須包含 school-photos.csv`);
    assert.ok(existsSync(coordsPath), `${folder} 必須包含 school-coordinates.csv`);
    assert.ok(existsSync(sharesPath), `${folder} 必須包含 senior-shares.csv`);
  }
});

test("REGIONAL_PHOTO_SLOTS 與 REGIONAL_COORDINATE_SLOTS 與 REGIONAL_SHARE_SLOTS 涵蓋全臺 15 就學區", async () => {
  assert.equal(REGIONAL_PHOTO_SLOTS.length, 15, "相片分槽必須精準涵蓋 15 就學區");
  assert.equal(REGIONAL_COORDINATE_SLOTS.length, 15, "經緯度分槽必須精準涵蓋 15 就學區");
  assert.equal(REGIONAL_SHARE_SLOTS.length, 15, "經驗分享分槽必須精準涵蓋 15 就學區");

  // 驗證總筆數完整保留
  const totalPhotos = REGIONAL_PHOTO_SLOTS.reduce((acc, s) => acc + s.rowCount, 0);
  assert.equal(totalPhotos, 9, "相片總數必須完整保留為 9 筆");

  const totalCoords = REGIONAL_COORDINATE_SLOTS.reduce((acc, s) => acc + s.rowCount, 0);
  assert.equal(totalCoords, 538, "經緯度座標總數必須完整保留為 538 筆");

  const totalShares = REGIONAL_SHARE_SLOTS.reduce((acc, s) => acc + s.rowCount, 0);
  assert.equal(totalShares, 4, "學長姐經驗分享總數必須完整保留為 4 筆");

  // 驗證所有分槽的 GitHub Edit URL 與 Raw URL 指向合法路徑
  for (const slot of [...REGIONAL_PHOTO_SLOTS, ...REGIONAL_COORDINATE_SLOTS, ...REGIONAL_SHARE_SLOTS]) {
    assert.match(
      slot.githubEditUrl,
      /^https:\/\/github\.com\/hsuray420\/jshs\/edit\/main\/content\/schools\/regions\//,
      `Slot ${slot.id} (${slot.fileName}) 必須指向 main 分支的 GitHub 編輯路徑`
    );
    assert.match(
      slot.githubRawUrl,
      /^https:\/\/github\.com\/hsuray420\/jshs\/blob\/main\/content\/schools\/regions\//,
      `Slot ${slot.id} (${slot.fileName}) 必須指向 main 分支的 GitHub 預覽路徑`
    );
  }
});

test("後台 AdminSegmentedConsole 包含相片、座標、分享之 15 就學區分區檢視與 GitHub 入口", async () => {
  const consoleContent = await readFile(resolve(root, "components/admin-segmented-console.tsx"), "utf8");

  assert.ok(consoleContent.includes("REGIONAL_PHOTO_SLOTS"), "後台必須載入 REGIONAL_PHOTO_SLOTS");
  assert.ok(consoleContent.includes("REGIONAL_COORDINATE_SLOTS"), "後台必須載入 REGIONAL_COORDINATE_SLOTS");
  assert.ok(consoleContent.includes("REGIONAL_SHARE_SLOTS"), "後台必須載入 REGIONAL_SHARE_SLOTS");

  assert.ok(consoleContent.includes("前往 GitHub 編輯相片 CSV ↗"), "必須具備前往 GitHub 編輯相片 CSV 連結");
  assert.ok(consoleContent.includes("前往 GitHub 編輯座標 ↗"), "必須具備前往 GitHub 編輯座標連結");
  assert.ok(consoleContent.includes("前往 GitHub 編輯分享 CSV ↗"), "必須具備前往 GitHub 編輯分享 CSV 連結");
});
