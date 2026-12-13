import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

const source = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("JSHS Design System defines the restrained palette and 1200px content frame", async () => {
  const tokens = await source("public/design-tokens.css");
  assert.match(tokens, /--brand-primary: #2563EB/);
  assert.match(tokens, /--success: #34A853/);
  assert.match(tokens, /--theme-planner-primary: #E11D48/);
  assert.match(tokens, /--theme-guide-primary: #0F766E/);
  assert.match(tokens, /--bg-page: #F7F9FC/);
  assert.match(tokens, /--content-max: 1200px/);
  assert.match(tokens, /--radius-md: 12px/);
});

test("the desktop header uses the shared primary navigation and full brand", async () => {
  const [header, catalog] = await Promise.all([source("components/site-header.tsx"), source("content/site-map.json")]);
  assert.match(header, /mobileNavigation = primaryNavigation/);
  assert.match(header, /mobileNavigation\.map/);
  assert.match(header, /SITE_NAME/);
  assert.match(header, /<SiteIcon name="school"/);
  assert.deepEqual(JSON.parse(catalog).primaryNavigation.map(({ label }) => label), ["找學校", "模擬考", "成績分析", "我的志願", "日程", "升學指南"]);
  assert.match(header, /memberName \|\| "登入"/);
});

test("the homepage follows the approved JSHS visual system and preserves the shared task routes", async () => {
  const [home, header, css] = await Promise.all([source("app/page.tsx"), source("components/site-header.tsx"), source("app/globals.css")]);
  assert.match(home, /找到屬於你的下一站。/);
  assert.match(home, /探索高中、高職與五專/);
  assert.match(home, new RegExp("/schools"));
  assert.match(home, new RegExp("/planner"));
  assert.match(home, new RegExp("/scores"));
  assert.match(header, /mobileNavigation = primaryNavigation/);
  assert.match(css, /\.jshs-hero-section/);
  assert.match(css, /\.jshs-button-primary/);
  assert.match(css, /\.jshs-card/);
});

test("reference function pages use the reusable feature hero instead of a coloured feature band", async () => {
  const [schools, tools, hero, themes, illustrations, css] = await Promise.all(["app/schools/page.tsx", "app/tools/page.tsx", "components/feature-hero.tsx", "lib/feature-themes.ts", "components/feature-illustrations.tsx", "app/globals.css"].map(source));
  assert.match(schools, /jshs-feature-school/);
  assert.match(await source("components/school-explorer.tsx"), /sv-hero/);
  assert.match(tools, /FeatureHero theme="analytics"/);
  assert.doesNotMatch(schools, /FeaturePageBand/);
  assert.doesNotMatch(tools, /FeaturePageBand/);
  for (const theme of ["schools", "tools", "planner", "schedule", "official", "guide", "trust"]) assert.match(themes, new RegExp(`${theme}:`));
  assert.match(hero, /FeatureIllustration/);
  assert.match(illustrations, /school-search/);
  assert.match(illustrations, /score-calculator/);
  assert.match(css, /\.jshs-feature-hero/);
});

test("admin and legacy guide inherit the same education iOS system", async () => {
  const [adminCss, guideCss, guideTailwindSource] = await Promise.all([
    readFile(new URL("../app/admin/styles.css", import.meta.url), "utf8"),
    readFile(new URL("../public/it_hs/guide.css", import.meta.url), "utf8"),
    readFile(new URL("../styles/guide-tailwind.css", import.meta.url), "utf8"),
  ]);

  for (const css of [adminCss, guideCss, guideTailwindSource]) {
    assert.match(css, /#FFFFFF/i);
    assert.match(css, /#F2F2F7/i);
    assert.match(css, /#1C1C1E/i);
    assert.match(css, /#007AFF/i);
    assert.match(css, /-apple-system,\s*"SF Pro Text",\s*"PingFang TC",\s*"Noto Sans TC"/);
    assert.doesNotMatch(css, /Plus Jakarta Sans|Fraunces|Nunito|linear-gradient\(135deg,\s*var\(--admin-primary/i);
  }

  assert.match(adminCss, /Education design guide v2/);
  assert.match(guideCss, /Education design guide v2/);
  assert.match(guideCss, /font-family: -apple-system, "SF Pro Text", "PingFang TC", "Noto Sans TC"/);
});
