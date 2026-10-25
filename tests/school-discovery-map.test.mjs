import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);
const read = (path) => readFile(new URL(path, root), "utf8");

test("school information architecture keeps one canonical query and a separate map", async () => {
  const [nationalPage, discoveryPage, siteMap, routes] = await Promise.all([
    read("app/schools/page.tsx"),
    read("app/schools/explore/page.tsx"),
    read("content/site-map.json"),
    read("content/route-metadata.json"),
  ]);
  assert.match(nationalPage, /SchoolExplorer/);
  assert.match(discoveryPage, /redirect\("\/schools"\)/);
  assert.match(siteMap, /"label": "全國校科查詢", "href": "\/schools"/);
  assert.match(routes, /"pathname": "\/schools\/explore"/);
});

test("discovery uses compact source-backed cards without school photography", async () => {
  const discovery = await read("components/school-discovery-explorer.tsx");
  for (const token of ["useSchoolSearchIndex", "normalizedSearchText", "admissionDistricts", "departmentNames", "共", "所學校"]) {
    assert.match(discovery, new RegExp(token));
  }
  assert.match(discovery, /readStoredDistrict/);
  assert.match(discovery, /writeStoredDistrict/);
  assert.doesNotMatch(discovery, /SchoolMedia|<img|next\/image/);
  assert.doesNotMatch(discovery, /人氣|排名|評分/);
});

test("map explorer is region-scoped, URL-addressable and resilient", async () => {
  const [map, config] = await Promise.all([
    read("components/school-map-explorer.tsx"),
    read("lib/school-map-config.ts"),
  ]);
  for (const token of ["URLSearchParams", "replaceState", "admissionDistricts", "departmentNames", "搜尋此區域", "mapSchoolPoints", "activeSchoolCode", "地圖暫時無法載入"]) {
    assert.match(map, new RegExp(token));
  }
  assert.match(config, /tile\.openstreetmap\.org/);
  assert.match(config, /OpenStreetMap contributors/);
  assert.doesNotMatch(map, /geolocation|getCurrentPosition/);
  assert.doesNotMatch(map, /Google 地圖/);
});

test("school query uses the shared region control while the map owns its location controls", async () => {
  const [control, discovery, map] = await Promise.all([
    read("components/school-region-control.tsx"),
    read("components/school-discovery-explorer.tsx"),
    read("components/school-map-explorer.tsx"),
  ]);
  assert.match(control, /getAvailableSchoolDataRegions/);
  assert.match(control, /writeStoredDistrict/);
  assert.match(discovery, /SchoolRegionControl/);
  assert.doesNotMatch(map, /SchoolRegionControl/);
  assert.match(map, /選擇要在地圖定位的學校/);
});

test("verified coordinate coverage is maintained in central coordinates dataset", async () => {
  const coordinates = await read("data/school_coordinates.csv");
  assert.match(coordinates, /學校代碼,學校名稱,緯度,經度/);
  assert.match(coordinates, /010301,國立華僑高級中等學校/);
});

test("school map workbench unifies search, dual-sync list, viewport search, and unlocated school hints", async () => {
  const [map, css] = await Promise.all([
    read("components/school-map-explorer.tsx"),
    read("components/school-discovery.css"),
  ]);

  // Integrated workbench layout tokens
  assert.match(map, /sm-workbench/);
  assert.match(map, /sm-sidebar/);
  assert.match(map, /sm-sheet-handle-bar/);
  assert.match(map, /sm-sheet-toggle-btn/);
  assert.match(css, /\.sm-layout\s*\{[^}]*grid-template-columns:\s*370px minmax\(0,1fr\);/s);

  // Unified search matching across multiple fields
  assert.match(map, /matchesSchool/);
  assert.match(map, /school\.code/);
  assert.match(map, /school\.city/);
  assert.match(map, /school\.departmentNames/);

  // Coordinate coverage & unlocated school handling
  assert.match(map, /所已核對座標/);
  assert.match(map, /尚無可驗證地圖座標/);
  assert.match(map, /未有可驗證座標的學校不會被錯誤標在地圖上/);

  // Bi-directional Enter & click positioning
  assert.match(map, /handleSearchKeyDown/);
  assert.match(map, /school-card-/);
  assert.match(map, /scrollIntoView/);
  assert.match(map, /searchViewport/);
  assert.match(map, /showWholeRegion/);
});
