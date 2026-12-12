import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("「資料與信任」下拉選單重構為上層 4 大核心按鈕 ＋ 下層橫向輕量連結列", async () => {
  const [megaMenu, footer] = await Promise.all([
    read("components/navigation/mega-menu.tsx"),
    read("components/site-footer.tsx"),
  ]);

  // Upper layer 4 big buttons
  assert.match(megaMenu, /官方資料來源與方法/);
  assert.match(megaMenu, /\/trust\/sources/);
  assert.match(megaMenu, /15 區建置與更新狀態/);
  assert.match(megaMenu, /\/trust\/status/);
  assert.match(megaMenu, /分享錄取成績／學長姐經驗/);
  assert.match(megaMenu, /\/schools\/alumni\?action=submit/);
  assert.match(megaMenu, /錯誤回報/);
  assert.match(megaMenu, /\/trust\/report/);

  // Lower layer compact utility bar
  assert.match(megaMenu, /關於本站/);
  assert.match(megaMenu, /\/trust\/about/);
  assert.match(megaMenu, /贊助與編輯獨立/);
  assert.match(megaMenu, /\/trust\/sponsor/);
  assert.match(megaMenu, /支持／合作/);
  assert.match(megaMenu, /\/support/);
  assert.match(megaMenu, /隱私權政策/);
  assert.match(megaMenu, /\/trust\/privacy/);
  assert.match(megaMenu, /服務條款/);
  assert.match(megaMenu, /\/trust\/terms/);
  assert.match(megaMenu, /Cookie／資料使用說明/);
  assert.match(megaMenu, /\/trust\/credibility/);

  // Bottom footer (SiteFooter) retains all links
  assert.match(footer, /關於本站/);
  assert.match(footer, /贊助與編輯獨立/);
  assert.match(footer, /支持／合作/);
  assert.match(footer, /隱私權政策/);
  assert.match(footer, /服務條款/);
  assert.match(footer, /Cookie／資料使用說明/);
});

test("建立直覺的「分享錄取成績 ＋ 學校心得」三大投稿入口與審核佇列連接", async () => {
  const [schoolDetail, historyExplorer, alumniExplorer, modal] = await Promise.all([
    read("components/school-detail-client.tsx"),
    read("components/admission-history-explorer.tsx"),
    read("components/school-alumni-explorer.tsx"),
    read("components/school-review-modal.tsx"),
  ]);

  // Entry 1: 學校詳情頁有「✍️ 分享我的錄取成績／就讀心得」按鈕，並鎖定預填本校
  assert.match(schoolDetail, /分享我的錄取成績／就讀心得/);
  assert.match(schoolDetail, /歷年錄取與學長姐心得/);
  assert.match(schoolDetail, /lockSchool=\{true\}/);

  // Entry 2: 歷年錄取與學長姐分享頁面均有「＋ 投稿我的錄取成績與心得」主按鈕
  assert.match(historyExplorer, /＋ 投稿我的錄取成績與心得/);
  assert.match(alumniExplorer, /＋ 投稿我的錄取成績與心得/);
  assert.match(alumniExplorer, /action=submit/);

  // Modal: 支援送出至 /api/school-reviews 寫入 D1 待審佇列
  assert.match(modal, /\/api\/school-reviews/);
  assert.match(modal, /POST/);
  assert.match(modal, /pending/);
  assert.match(modal, /examScore/);
  assert.match(modal, /admissionScore/);
  assert.match(modal, /admissionResult/);
});
