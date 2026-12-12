import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(path, "utf8");

test("admin console exposes 4 core segmented slots and a shared shell", async () => {
  assert.match(await read("app/admin/page.tsx"), /requireAdmin/);
  assert.match(await read("app/admin/layout.tsx"), /AdminShell/);
  const consoleComp = await read("components/admin-segmented-console.tsx");
  assert.match(consoleComp, /REGIONAL_SCHOOL_SLOTS/);
  assert.match(consoleComp, /MAP_COORDINATES_SLOT/);
  assert.match(consoleComp, /ADMISSION_SCORES_SLOT/);
  assert.match(consoleComp, /REGIONAL_ADMISSION_SLOTS/);
  assert.match(consoleComp, /SENIOR_SHARES_SLOT/);
});

test("admin payment security never exposes payment secrets to client bundles", async () => {
  const settingsApi = await read("app/api/admin/settings/route.ts");
  assert.doesNotMatch(settingsApi, /settings\.get\("(?:hashkey|hashiv|ecpay_hash|ecpay_iv)"\)/i);
});
