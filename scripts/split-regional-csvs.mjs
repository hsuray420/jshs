import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.cwd(), "site");
const actualRoot = fs.existsSync(path.join(root, "data")) ? root : process.cwd();

const REGION_FOLDERS = [
  { id: "tp", name: "基北區", folder: "基北區_tp" },
  { id: "taoyuan-lienchiang", name: "桃連區", folder: "桃連區_taoyuan-lienchiang" },
  { id: "hsinchu-miaoli", name: "竹苗區", folder: "竹苗區_hsinchu-miaoli" },
  { id: "ct", name: "中投區", folder: "中投區_ct" },
  { id: "kaohsiung", name: "高雄區", folder: "高雄區_kaohsiung" },
  { id: "changhua", name: "彰化區", folder: "彰化區_changhua" },
  { id: "yunlin", name: "雲林區", folder: "雲林區_yunlin" },
  { id: "chiayi", name: "嘉義區", folder: "嘉義區_chiayi" },
  { id: "tainan", name: "臺南區", folder: "臺南區_tainan" },
  { id: "pingtung", name: "屏東區", folder: "屏東區_pingtung" },
  { id: "ilan", name: "宜蘭區", folder: "宜蘭區_ilan" },
  { id: "hualien", name: "花蓮區", folder: "花蓮區_hualien" },
  { id: "taitung", name: "臺東區", folder: "臺東區_taitung" },
  { id: "penghu", name: "澎湖區", folder: "澎湖區_penghu" },
  { id: "kinmen", name: "金門區", folder: "金門區_kinmen" },
];

// 1. Build map from schoolCode -> districtId by inspecting the 15 region school catalog CSVs
const regionsDir = path.join(actualRoot, "content/schools/regions");
const codeToDistrictId = new Map();

for (const region of REGION_FOLDERS) {
  const dirPath = path.join(regionsDir, region.folder);
  if (!fs.existsSync(dirPath)) continue;
  const files = fs.readdirSync(dirPath).filter(
    (f) => f.endsWith(".csv") && f !== "admission-history.csv" && !f.startsWith("school-") && !f.startsWith("senior-")
  );
  for (const f of files) {
    const raw = fs.readFileSync(path.join(dirPath, f), "utf8");
    const lines = raw.trim().split("\n");
    const header = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
    const codeIdx = header.indexOf("學校代碼");
    if (codeIdx === -1) continue;
    for (const line of lines.slice(1)) {
      if (!line.trim()) continue;
      const parts = line.split(",");
      const code = parts[codeIdx]?.replace(/^"|"$/g, "").trim();
      if (code) {
        codeToDistrictId.set(code, region.id);
      }
    }
  }
}

console.log(`Mapped ${codeToDistrictId.size} school codes to their 15 districts.`);

// ==========================================
// 2. Split school_photos.csv into 15 regions
// ==========================================
const photosPath = path.join(actualRoot, "data/school_photos.csv");
if (fs.existsSync(photosPath)) {
  const raw = fs.readFileSync(photosPath, "utf8");
  const lines = raw.trim().split("\n");
  const header = lines[0];
  const photoRowsByDistrict = new Map(REGION_FOLDERS.map((r) => [r.id, []]));

  for (const line of lines.slice(1)) {
    if (!line.trim()) continue;
    const code = line.split(",")[0].replace(/"/g, "").trim();
    const dId = codeToDistrictId.get(code);
    if (dId && photoRowsByDistrict.has(dId)) {
      photoRowsByDistrict.get(dId).push(line);
    } else {
      console.warn(`Photo school code ${code} not mapped to any district!`);
      // Default to tp if unmapped
      photoRowsByDistrict.get("tp").push(line);
    }
  }

  for (const region of REGION_FOLDERS) {
    const targetDir = path.join(regionsDir, region.folder);
    fs.mkdirSync(targetDir, { recursive: true });
    const rows = photoRowsByDistrict.get(region.id) || [];
    const content = [header, ...rows].join("\n") + "\n";
    const targetPath = path.join(targetDir, "school-photos.csv");
    fs.writeFileSync(targetPath, content, "utf8");
    console.log(`[Photo Slot] ${region.name} (${region.id}): ${rows.length} photos -> ${path.relative(actualRoot, targetPath)}`);
  }
}

// ===============================================
// 3. Split school_coordinates.csv into 15 regions
// ===============================================
const coordsPath = path.join(actualRoot, "data/school_coordinates.csv");
if (fs.existsSync(coordsPath)) {
  const raw = fs.readFileSync(coordsPath, "utf8");
  const lines = raw.trim().split("\n");
  const header = lines[0];
  const coordRowsByDistrict = new Map(REGION_FOLDERS.map((r) => [r.id, []]));

  for (const line of lines.slice(1)) {
    if (!line.trim()) continue;
    const code = line.split(",")[0].replace(/"/g, "").trim();
    const dId = codeToDistrictId.get(code);
    if (dId && coordRowsByDistrict.has(dId)) {
      coordRowsByDistrict.get(dId).push(line);
    } else {
      console.warn(`Coordinate school code ${code} not mapped to any district!`);
      coordRowsByDistrict.get("tp").push(line);
    }
  }

  for (const region of REGION_FOLDERS) {
    const targetDir = path.join(regionsDir, region.folder);
    fs.mkdirSync(targetDir, { recursive: true });
    const rows = coordRowsByDistrict.get(region.id) || [];
    const content = [header, ...rows].join("\n") + "\n";
    const targetPath = path.join(targetDir, "school-coordinates.csv");
    fs.writeFileSync(targetPath, content, "utf8");
    console.log(`[Coord Slot] ${region.name} (${region.id}): ${rows.length} coords -> ${path.relative(actualRoot, targetPath)}`);
  }
}

// ===========================================
// 4. Split senior_shares.csv into 15 regions
// ===========================================
const sharesPath = path.join(actualRoot, "data/senior_shares.csv");
if (fs.existsSync(sharesPath)) {
  const raw = fs.readFileSync(sharesPath, "utf8");
  const lines = raw.trim().split("\n");
  const header = lines[0];
  const shareRowsByDistrict = new Map(REGION_FOLDERS.map((r) => [r.id, []]));

  for (const line of lines.slice(1)) {
    if (!line.trim()) continue;
    const dCol = line.split(",")[1]?.replace(/"/g, "").trim();
    const dId = dCol || "tp";
    if (shareRowsByDistrict.has(dId)) {
      shareRowsByDistrict.get(dId).push(line);
    } else {
      shareRowsByDistrict.get("tp").push(line);
    }
  }

  for (const region of REGION_FOLDERS) {
    const targetDir = path.join(regionsDir, region.folder);
    fs.mkdirSync(targetDir, { recursive: true });
    const rows = shareRowsByDistrict.get(region.id) || [];
    const content = [header, ...rows].join("\n") + "\n";
    const targetPath = path.join(targetDir, "senior-shares.csv");
    fs.writeFileSync(targetPath, content, "utf8");
    console.log(`[Share Slot] ${region.name} (${region.id}): ${rows.length} shares -> ${path.relative(actualRoot, targetPath)}`);
  }
}

console.log("\nAll regional CSV partitioning completed successfully!");
