import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import test from "node:test";

const root = new URL("../", import.meta.url);
const source = (path) => readFile(new URL(path, root), "utf8");
const textualExtensions = new Set([".css", ".htm", ".html", ".js", ".json", ".md", ".mjs", ".svg", ".ts", ".tsx", ".txt"]);

async function collectTextFiles(directory) {
  const entries = await readdir(new URL(`${directory}/`, root), { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectTextFiles(path));
    else if (textualExtensions.has(extname(entry.name))) files.push(path);
  }
  return files;
}

test("the homepage hero asset stays above the page background at every viewport", async () => {
  const css = await source("components/css/home.css");
  assert.match(css, /\.jshs-hero-image \{[^}]*background-image:url\s*\("\/images\/hero-students-production\.png"\);[^}]*z-index:0;/s);
  assert.match(css, /\.jshs-hero-content \{[^}]*position:relative;[^}]*z-index:1;/s);
});

test("homepage hero presents the unified school search and quick actions", async () => {
  const [home, popularComp, searchComp, quickComp, css] = await Promise.all([
    source("app/page.tsx"),
    source("components/HomePopularSchoolsByDistrict.tsx"),
    source("components/HomeUnifiedSearch.tsx"),
    source("components/HomeQuickActions.tsx"),
    source("components/css/home.css"),
  ]);

  for (const copy of [
    "116 學年度升學資訊",
    "找到屬於你的下一站。",
    "探索高中、高職與五專，",
    "從認識學校開始，找到適合自己的方向。",
    "瀏覽所有學校",
  ]) assert.match(home, new RegExp(copy));

  // "認識更多學校" and description moved to HomePopularSchoolsByDistrict component
  for (const copy of [
    "認識更多學校",
    "查看高中、高職與五專的官方資料，找到適合你的選擇。",
  ]) assert.match(popularComp, new RegExp(copy));

  assert.match(home, /<HomeUnifiedSearch\s*\/>/);
  assert.match(home, /<HomeQuickActions\s*\/>/);
  assert.match(searchComp, /className="jshs-unified-search"/);
  assert.match(searchComp, /name="q"/);
  assert.match(quickComp, /會考落點與成績分析/);
  assert.match(quickComp, /116 模擬志願選填/);
  assert.match(css, /\.jshs-unified-search\s*\{/);
  assert.match(css, /@media\s*\(max-width:767px\)[\s\S]*?\.jshs-hero-section\s*\{[^}]*display:flex;[^}]*flex-direction:column;/s);
});

test("desktop header uses a collision-safe three-zone layout and calibrated controls", async () => {
  const [css, menu] = await Promise.all([source("components/css/header.css"), source("components/navigation/mega-menu.tsx")]);
  assert.match(css, /@media\s*\(min-width:\s*1024px\)\s*\{[\s\S]*?\.jshs-header-inner\s*\{[\s\S]*?display:\s*grid;[\s\S]*?grid-template-columns:\s*max-content minmax\(0,\s*1fr\) max-content;[\s\S]*?height:\s*100%;[\s\S]*?max-width:\s*1680px;[\s\S]*?padding-inline:\s*0;/s);
  assert.match(css, /\.jshs-desktop-nav \{[^}]*gap: clamp\(2px, 0\.35vw, 6px\);[^}]*height: 100%;[^}]*justify-content: center;/s);
  assert.match(css, /\.jshs-desktop-more > button \{[^}]*height: 40px;[^}]*padding: 0 clamp\(6px, 0\.65vw, 10px\);/s);
  assert.match(css, /\.jshs-home-header-search \{ width: var\(--tap-target\); \}/);
  assert.match(css, /\.jshs-login-link \{ gap: var\(--space-2\); padding-inline: var\(--space-2\); \}/);
  assert.match(css, /\.jshs-header-menu-button \{ display:none !important; \}/);
  assert.match(css, /@media \(max-width:1023px\)\s*\{[\s\S]*?\.jshs-desktop-nav\s*\{ display:none !important; \}[\s\S]*?\.jshs-header-menu-button\s*\{ display:grid !important; \}/);
  assert.match(menu, /name="chevron-down" size=\{16\}/);
});

test("the only formal public site name is 全國國中升學資訊網", async () => {
  assert.match(await source("lib/brand.ts"), /SITE_NAME = "全國國中升學資訊網"/);
  const files = (await Promise.all(["app", "components", "content", "lib", "public"].map(collectTextFiles))).flat();
  const offenders = [];
  for (const path of files) {
    if ((await source(path)).includes("全國國中生升學資訊網")) offenders.push(path);
  }
  assert.deepEqual(offenders, [], `incorrect formal site name remains in: ${offenders.join(", ")}`);
});
