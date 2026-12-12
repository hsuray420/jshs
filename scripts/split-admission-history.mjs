import fs from "node:fs";
import path from "node:path";
import { REGION_REGISTRY } from "../lib/school-data/regional-loader.mjs";
import { parseCsvRows } from "../lib/school-catalog.mjs";

const root = fs.existsSync(path.resolve(process.cwd(), "data/admission_scores.csv"))
  ? process.cwd()
  : path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const rawScoresPath = path.resolve(root, "data/admission_scores.csv");

const nameToId = {
  "基北區": "tp",
  "桃連區": "taoyuan-lienchiang",
  "竹苗區": "hsinchu-miaoli",
  "中投區": "ct",
  "高雄區": "kaohsiung",
  "彰化區": "changhua",
  "臺南區": "tainan",
  "雲林區": "yunlin",
  "嘉義區": "chiayi",
  "屏東區": "pingtung",
  "宜蘭區": "ilan",
  "花蓮區": "hualien",
  "臺東區": "taitung",
  "澎湖區": "penghu",
  "金門區": "kinmen",
};

const historyHeaders = [
  "學校代碼",
  "學校名稱",
  "學制分類",
  "縣市",
  "區",
  "科系與名額",
  "最低錄取分數",
  "分數年度",
  "分數來源備註",
  "資料性質",
];

function csvEscape(val) {
  const str = String(val ?? "").trim();
  if (/[",\n\r]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

if (!fs.existsSync(rawScoresPath)) {
  console.error("Missing data/admission_scores.csv");
  process.exit(1);
}

const rawCsv = fs.readFileSync(rawScoresPath, "utf8");
const rawRows = parseCsvRows(rawCsv);
const header = rawRows[0] || [];
const indexes = new Map(header.map((h, i) => [h.trim(), i]));
const at = (row, col) => row[indexes.get(col)]?.trim() || "";

const rowsByDistrict = new Map();
for (const r of REGION_REGISTRY) {
  rowsByDistrict.set(r.id, []);
}

for (const row of rawRows.slice(1)) {
  if (!row.some(Boolean)) continue;
  const dName = at(row, "就學區");
  const dId = nameToId[dName];
  if (!dId) {
    console.warn(`Unknown district in admission_scores: ${dName}`);
    continue;
  }
  const cleanRow = [
    at(row, "學校代碼"),
    at(row, "學校名稱"),
    at(row, "學制分類"),
    at(row, "縣市"),
    at(row, "區"),
    at(row, "科系與名額"),
    at(row, "最低錄取分數"),
    at(row, "分數年度"),
    at(row, "分數來源備註"),
    at(row, "資料性質") || "非官方整理",
  ];
  rowsByDistrict.get(dId).push(cleanRow);
}

let totalSplitRows = 0;
for (const region of REGION_REGISTRY) {
  const dId = region.id;
  const relativeDir = path.dirname(region.csvPath.replace(/^content\/schools\/regions\//, ""));
  const targetDir = path.resolve(root, "content/schools/regions", relativeDir);
  const targetCsv = path.join(targetDir, "admission-history.csv");
  const publicDir = path.resolve(root, "public/it_hs", dId);
  const publicCsv = path.join(publicDir, "admission-history.csv");

  const rows = rowsByDistrict.get(dId) || [];
  totalSplitRows += rows.length;

  const csvContent = [historyHeaders, ...rows]
    .map((r) => r.map(csvEscape).join(","))
    .join("\n") + "\n";

  fs.mkdirSync(targetDir, { recursive: true });
  fs.writeFileSync(targetCsv, csvContent, "utf8");

  fs.mkdirSync(publicDir, { recursive: true });
  fs.writeFileSync(publicCsv, csvContent, "utf8");

  console.log(`[${region.name} (${dId})]: ${rows.length} rows -> ${path.relative(root, targetCsv)}`);
}

console.log(`\nSuccessfully split ${totalSplitRows} admission history records across all 15 school districts!`);
