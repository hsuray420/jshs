import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("admin persistence contains drafts and immutable audit records", async () => {
  const store = await read("db/admin-store.ts");
  assert.match(store, /CREATE TABLE IF NOT EXISTS school_data_drafts/);
  assert.match(store, /CREATE TABLE IF NOT EXISTS school_data_audit/);
  assert.match(store, /listSchoolDataAudit/);
  assert.match(store, /createSchoolDataAuditEntries/);
});

test("school editor requires preview before publish and supports draft save", async () => {
  const editor = await read("components/admin-school-detail-editor.tsx");
  assert.match(editor, /儲存草稿/);
  assert.match(editor, /預覽變更/);
  assert.match(editor, /確認發布/);
  assert.doesNotMatch(editor, />儲存並同步 GitHub</);
});

test("admin exposes 4 segmented data console slots with GitHub links", async () => {
  const [shell, consoleComp, registry] = await Promise.all([
    read("components/admin-shell.tsx"),
    read("components/admin-segmented-console.tsx"),
    read("lib/csv-data-registry.ts"),
  ]);
  assert.match(shell, /全國國中升學資訊網 資料中控台/);
  assert.match(consoleComp, /REGIONAL_SCHOOL_SLOTS/);
  assert.match(consoleComp, /前往 GitHub 編輯/);
  assert.match(registry, /getGitHubEditUrl/);
});

test("school publish route checks same-origin requests and publish role", async () => {
  const [route, store] = await Promise.all([
    read("app/api/admin/schools/[schoolCode]/route.ts"),
    read("db/admin-store.ts"),
  ]);
  assert.match(route, /assertSameOrigin/);
  assert.match(route, /requireAdminRole/);
  assert.match(route, /consumeAdminRateLimit/);
  assert.match(store, /CREATE TABLE IF NOT EXISTS admin_rate_limits/);
  assert.match(route, /preview/);
  assert.match(route, /publish/);
});
