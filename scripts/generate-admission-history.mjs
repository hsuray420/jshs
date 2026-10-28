import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseCsvRows } from "../lib/school-catalog.mjs";
import { allRegions, regionalAdmissionHistoryPath } from "./school-csv-source.mjs";

const root = existsSync(resolve(process.cwd(), "public/it_hs/district-metadata.json"))
  ? process.cwd()
  : resolve(new URL(".", import.meta.url).pathname, "..");
const metadata = JSON.parse(await readFile(resolve(root, "public/it_hs/district-metadata.json"), "utf8"));
const districtCodes = allRegions.map((region) => region.id);

const districtEntries = await Promise.all(districtCodes.map(async (districtCode) => {
  const district = metadata.districts[districtCode];
  const csvPath = regionalAdmissionHistoryPath(districtCode);
  const csv = await readFile(csvPath, "utf8");
  const rows = parseCsvRows(csv);
  const headers = (rows[0] || []).map((header) => header.replace(/^\uFEFF/, "").trim());
  const indexes = new Map(headers.map((header, index) => [header, index]));
  const at = (row, name) => row[indexes.get(name)]?.trim() || "";
  return rows.slice(1).filter((row) => row.some(Boolean)).map((row) => ({
    districtCode,
    districtLabel: district?.label || districtCode,
    academicYear: district?.academicYear || "115",
    dataStatus: district?.dataStatus || "available",
    sourceName: at(row, "資料性質") || "非官方整理",
    sourceUrl: "",
    code: at(row, "學校代碼"),
    name: at(row, "學校名稱"),
    program: at(row, "學制分類"),
    city: at(row, "縣市"),
    area: at(row, "區"),
    departmentsRaw: at(row, "科系與名額"),
    referenceScore: at(row, "最低錄取分數"),
    scoreYear: at(row, "分數年度"),
    sourceNote: at(row, "分數來源備註"),
    sourceType: "community",
    sourceId: `history-community-${districtCode}-115`,
  })).filter((school) => school.code && school.name && school.referenceScore);
}));

const schools = districtEntries.flat();
await writeFile(
  resolve(root, "public/it_hs/admission-history.json"),
  `${JSON.stringify({ version: metadata.version, updatedAt: metadata.updatedAt, sourceType: "community", schools })}\n`,
  "utf8",
);
const records = schools.map((school, index) => {
  const deptName = school.departmentsRaw ? school.departmentsRaw.split(/[:：(（;；]/)[0].trim() : "";
  const programName = deptName || school.program || "普通科";
  return {
    id: `${school.districtCode}-${school.code}-${school.scoreYear || school.academicYear}-${index + 1}`,
    district: school.districtCode,
    schoolCode: school.code,
    schoolName: school.name,
    programCode: programName,
    programName,
    schoolYear: school.scoreYear || school.academicYear,
    recordType: "admission_reference",
    metricType: "community_reference",
    scoreValue: school.referenceScore,
    scoreLabel: "社群整理的歷年參考分數",
    sourceType: "community",
    sourceId: school.sourceId,
    sourceTitle: school.sourceName,
    sourceUrl: school.sourceUrl,
    verifiedAt: "",
    retrievedAt: metadata.updatedAt,
    dataSchoolYear: school.scoreYear || school.academicYear,
    yearStatus: "current",
    status: "pending_verification",
    notes: school.sourceNote ? `${school.program ? `【${school.program}】` : ""}${school.sourceNote}` : (school.program ? `【${school.program}】非官方社群參考，不能用作當年度錄取預測。` : "非官方社群參考，不能用作當年度錄取預測。"),
  };
});
await writeFile(
  resolve(root, "public/it_hs/historical-records.json"),
  `${JSON.stringify({ version: metadata.version, updatedAt: metadata.updatedAt, records })}\n`,
  "utf8",
);

function csvEscape(val) {
  const str = String(val ?? "").trim();
  if (/[",\n\r]/.test(str)) return `"${str.replaceAll('"', '""')}"`;
  return str;
}
const centralHeader = ["就學區", "學校代碼", "學校名稱", "學制分類", "縣市", "區", "科系與名額", "最低錄取分數", "分數年度", "分數來源備註", "資料性質"];
const centralRows = schools.map((s) => [
  s.districtLabel,
  s.code,
  s.name,
  s.program,
  s.city,
  s.area,
  s.departmentsRaw,
  s.referenceScore,
  s.scoreYear,
  s.sourceNote,
  s.sourceName,
]);
const centralCsv = [centralHeader, ...centralRows].map((r) => r.map(csvEscape).join(",")).join("\n") + "\n";
await writeFile(resolve(root, "data/admission_scores.csv"), centralCsv, "utf8");

console.log(`Generated non-official admission history from 15 regional CSVs: ${schools.length} records.`);
