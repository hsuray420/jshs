import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { parseCsvRows } from "../lib/school-catalog.mjs";

const root = resolve(new URL(".", import.meta.url).pathname, "..");
const outDir1 = resolve(root, "content/schools/generated");
const outDir2 = resolve(root, "public/data");

await mkdir(outDir1, { recursive: true });
await mkdir(outDir2, { recursive: true });

function parseCsv(csvText) {
  const rows = parseCsvRows(csvText);
  if (!rows.length) return [];
  const headers = rows[0].map((h) => h.replace(/^\uFEFF/, "").trim());
  return rows.slice(1).filter((r) => r.some(Boolean)).map((row) => {
    const item = {};
    headers.forEach((h, idx) => {
      item[h] = row[idx]?.trim() ?? "";
    });
    return item;
  });
}

async function writeOutputs(name, data) {
  const json = JSON.stringify(data, null, 2) + "\n";
  await writeFile(resolve(outDir1, `${name}.json`), json, "utf8");
  await writeFile(resolve(outDir2, `${name}.json`), json, "utf8");
}

// 1. Mock Exam Answers
async function compileMockAnswers() {
  const path = resolve(root, "data/mock_exam_answers.csv");
  if (!existsSync(path)) return;
  const raw = await readFile(path, "utf8");
  const parsed = parseCsv(raw);
  const records = parsed.map((row) => ({
    examId: row["exam_id"],
    year: row["學年度"],
    examName: row["模考名稱"],
    district: row["就學區"],
    subject: row["科目"],
    questionNumber: row["題號"],
    answer: row["標準答案"],
    note: row["配分或備註"] || "",
  }));
  await writeOutputs("mock-exam-answers", records);
  console.log(`Compiled mock-exam-answers: ${records.length} records`);
}

// 2. Schedules
async function compileSchedules() {
  const path = resolve(root, "data/schedules.csv");
  if (!existsSync(path)) return;
  const raw = await readFile(path, "utf8");
  const parsed = parseCsv(raw);
  const records = parsed.map((row) => ({
    id: row["id"],
    stage: row["階段"],
    title: row["事件名稱"],
    startDate: row["開始日期"],
    endDate: row["結束日期"] || row["開始日期"],
    eventDate: row["開始日期"],
    district: row["適用就學區"],
    status: row["狀態"] || "pending",
    description: row["說明文字"] || "",
  }));
  await writeOutputs("schedules", records);
  console.log(`Compiled schedules: ${records.length} records`);
}

// 3. Schedule Tasks
async function compileScheduleTasks() {
  const path = resolve(root, "data/schedule_tasks.csv");
  if (!existsSync(path)) return;
  const raw = await readFile(path, "utf8");
  const parsed = parseCsv(raw);
  const records = parsed.map((row) => ({
    id: row["id"],
    title: row["標題"],
    detail: row["詳細說明"],
    stage: row["建議完成階段"] || "升學準備期",
  }));
  await writeOutputs("schedule-tasks", records);
  console.log(`Compiled schedule-tasks: ${records.length} records`);
}

// 4. Guide Articles
async function compileGuideArticles() {
  const path = resolve(root, "data/guide_articles.csv");
  if (!existsSync(path)) return;
  const raw = await readFile(path, "utf8");
  const parsed = parseCsv(raw);
  const records = parsed.map((row) => {
    const rawBody = row["內容段落"] || "";
    const parts = rawBody.split(/【(.*?)】\s*\n/);
    const intro = parts[0]?.trim() || "";
    const sections = [];
    for (let i = 1; i < parts.length; i += 2) {
      if (parts[i] && parts[i + 1]) {
        sections.push([parts[i].trim(), parts[i + 1].trim()]);
      }
    }
    return {
      id: row["id"],
      slug: row["slug"],
      category: row["分類"],
      title: row["標題"],
      summary: row["摘要"],
      body: intro || rawBody,
      sections: sections.length ? sections : [["核心要點", rawBody]],
      updatedAt: row["更新日期"],
      publishedAt: row["更新日期"],
      lastCheckedAt: row["更新日期"],
      academicYear: "115",
      districts: ["全國"],
      tags: [row["分類"] || "升學指南", "國中升學"],
      status: "published",
      relatedTools: [["確認就學區", "/schools"], ["查看時程", "/schedule"], ["整理志願", "/planner"]],
      sources: [{ label: "教育部／全國高級中等學校免試入學資訊", url: "https://12basic.edu.tw/", note: "官方資訊" }],
      order: Number(row["排序"]) || 1,
    };
  });
  await writeOutputs("guide-articles", records);
  console.log(`Compiled guide-articles: ${records.length} records`);
}

// 5. Guide Glossary
async function compileGuideGlossary() {
  const path = resolve(root, "data/guide_glossary.csv");
  if (!existsSync(path)) return;
  const raw = await readFile(path, "utf8");
  const parsed = parseCsv(raw);
  const records = parsed.map((row) => ({
    id: row["id"],
    category: row["類別"],
    term: row["名稱"],
    plainExplanation: row["白話說明"],
    commonMisconception: row["常見迷思或注意事項"],
    officialBasis: row["官方依據"],
  }));
  await writeOutputs("guide-glossary", records);
  console.log(`Compiled guide-glossary: ${records.length} records`);
}

// 6. Official News
async function compileOfficialNews() {
  const path = resolve(root, "data/official_news.csv");
  if (!existsSync(path)) return;
  const raw = await readFile(path, "utf8");
  const parsed = parseCsv(raw);
  const records = parsed.map((row) => ({
    id: row["id"],
    publishDate: row["發布日期"],
    district: row["就學區"],
    title: row["標題"],
    summary: row["摘要"],
    officialUrl: row["官方連結"],
    issuer: row["來源單位"],
  }));
  await writeOutputs("official-news", records);
  console.log(`Compiled official-news: ${records.length} records`);
}

// 7. Admission Guides
async function compileAdmissionGuides() {
  const path = resolve(root, "data/admission_guides.csv");
  if (!existsSync(path)) return;
  const raw = await readFile(path, "utf8");
  const parsed = parseCsv(raw);
  const records = parsed.map((row) => ({
    districtId: row["district_id"],
    districtName: row["就學區名稱"],
    academicYear: row["學年度"],
    hostSchool: row["主辦學校"],
    officialWebsite: row["官方網站"],
    brochurePdfUrl: row["簡章PDF連結"],
    updateStatus: row["更新狀態"],
  }));
  await writeOutputs("admission-guides", records);
  console.log(`Compiled admission-guides: ${records.length} records`);
}

// 8. Trust Sources
async function compileTrustSources() {
  const path = resolve(root, "data/trust_sources.csv");
  if (!existsSync(path)) return;
  const raw = await readFile(path, "utf8");
  const parsed = parseCsv(raw);
  const records = parsed.map((row) => ({
    id: row["id"],
    type: row["類型"],
    titleOrDataset: row["標題或資料集"],
    districtOrScope: row["就學區或範圍"],
    issuerOrVersion: row["來源單位或版本"],
    statusOrReason: row["狀態或原因"],
    date: row["擷取或發布日期"],
    verifiedAt: row["校核日期"],
    urlOrBasis: row["連結或依據"],
    notes: row["備註說明"],
  }));
  await writeOutputs("trust-sources", records);
  console.log(`Compiled trust-sources: ${records.length} records`);
}

// 9. Senior Shares (15 Regional Partitioned Slots + Consolidated data/senior_shares.csv)
async function compileSeniorShares() {
  const regionsDir = resolve(root, "content/schools/regions");
  const parsedRows = [];
  const seenIds = new Set();

  if (existsSync(regionsDir)) {
    const folders = readdirSync(regionsDir);
    for (const folder of folders) {
      const regCsv = resolve(regionsDir, folder, "senior-shares.csv");
      if (existsSync(regCsv)) {
        const raw = await readFile(regCsv, "utf8");
        for (const row of parseCsv(raw)) {
          const id = row["id"] || "";
          if (id && !seenIds.has(id)) {
            seenIds.add(id);
            parsedRows.push(row);
          }
        }
      }
    }
  }

  // Also merge/fallback to data/senior_shares.csv
  const rootCsv = resolve(root, "data/senior_shares.csv");
  if (existsSync(rootCsv)) {
    const raw = await readFile(rootCsv, "utf8");
    for (const row of parseCsv(raw)) {
      const id = row["id"] || "";
      if (id && !seenIds.has(id)) {
        seenIds.add(id);
        parsedRows.push(row);
      }
    }
  }

  const records = parsedRows.map((row) => ({
    id: row["id"],
    district: row["就學區"],
    school_code: row["學校代碼"],
    school_name: row["學校名稱"],
    nickname: row["暱稱或畢業國中"],
    graduation_year: row["畢業年度"],
    exam_score: row["會考成績"],
    admission_score: row["錄取分數"],
    admission_result: row["錄取結果"],
    content: row["經驗分享內文"],
    status: row["審核狀態"] || "approved",
    approved_at: row["通過時間"] || "",
    created_at: row["通過時間"] || new Date().toISOString(),
  }));
  await writeOutputs("senior-shares", records);
  console.log(`Compiled senior-shares: ${records.length} records`);
}

function formatImageKitThumbnail(url, transform = "w-540,h-340,c-maintain_ratio,f-auto,q-80") {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed.includes("ik.imagekit.io")) return trimmed;
  if (trimmed.includes("tr:") || trimmed.includes("tr=")) return trimmed;
  const sep = trimmed.includes("?") ? "&" : "?";
  return `${trimmed}${sep}tr=${transform}`;
}

// 10. School Photos & CC Licensing (15 Regional Partitioned Slots + Consolidated data/school_photos.csv)
async function compileSchoolPhotos() {
  const regionsDir = resolve(root, "content/schools/regions");
  const parsedRows = [];
  const seenCodes = new Set();

  if (existsSync(regionsDir)) {
    const folders = readdirSync(regionsDir);
    for (const folder of folders) {
      const regCsv = resolve(regionsDir, folder, "school-photos.csv");
      if (existsSync(regCsv)) {
        const raw = await readFile(regCsv, "utf8");
        for (const row of parseCsv(raw)) {
          const code = row["school_code"] || row["學校代碼"] || "";
          if (code && !seenCodes.has(code)) {
            seenCodes.add(code);
            parsedRows.push(row);
          }
        }
      }
    }
  }

  // Also merge/fallback to data/school_photos.csv
  const rootCsv = resolve(root, "data/school_photos.csv");
  if (existsSync(rootCsv)) {
    const raw = await readFile(rootCsv, "utf8");
    for (const row of parseCsv(raw)) {
      const code = row["school_code"] || row["學校代碼"] || "";
      if (code && !seenCodes.has(code)) {
        seenCodes.add(code);
        parsedRows.push(row);
      }
    }
  }

  const map = {};
  const list = [];
  for (const row of parsedRows) {
    const code = row["school_code"] || row["學校代碼"] || "";
    if (!code) continue;
    const item = {
      schoolCode: code,
      schoolName: row["school_name"] || row["學校名稱"] || "",
      imageUrl: row["image_url"] || row["照片網址"] || "",
      thumbnailUrl: formatImageKitThumbnail(row["thumbnail_url"] || row["縮圖網址"] || row["image_url"] || ""),
      authorName: row["author_name"] || row["作者署名"] || "",
      licenseName: row["license_name"] || row["授權名稱"] || "",
      licenseUrl: row["license_url"] || row["授權條款網址"] || "",
      sourceType: row["source_type"] || row["來源類型"] || "wikimedia-commons",
      sourceArticleUrl: row["source_article_url"] || row["條目網址"] || "",
      sourceFilePageUrl: row["source_file_page_url"] || row["檔案說明頁網址"] || "",
      modificationNotes: row["modification_notes"] || row["修改說明"] || "",
      verificationStatus: row["verification_status"] || row["審核狀態"] || "verified",
      publicationStatus: row["publication_status"] || row["發布狀態"] || "published",
      updatedAt: row["updated_at"] || row["更新時間"] || new Date().toISOString(),
    };
    map[code] = item;
    list.push(item);
  }
  await writeOutputs("school-photos", { map, list });
  console.log(`Compiled school-photos: ${list.length} records`);
}

async function run() {
  await compileMockAnswers();
  await compileSchedules();
  await compileScheduleTasks();
  await compileGuideArticles();
  await compileGuideGlossary();
  await compileOfficialNews();
  await compileAdmissionGuides();
  await compileTrustSources();
  await compileSeniorShares();
  await compileSchoolPhotos();
  console.log("All CSV data successfully compiled into production JSON artifacts!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
