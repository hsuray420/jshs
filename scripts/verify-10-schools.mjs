import { searchWikipediaSchoolPhotos } from "../lib/wikipedia-media.ts";
import { getSchoolSearchIndex } from "../lib/school-search-index.ts";

const TARGET_SCHOOLS = [
  { code: "353301", desc: "臺北市公立普通高中（男校龍頭）" },
  { code: "353303", desc: "臺北市公立普通高中（女校龍頭）" },
  { code: "330301", desc: "臺北市國立附屬高中" },
  { code: "013304", desc: "新北市立公立高中" },
  { code: "033306", desc: "桃園市立頂尖高中" },
  { code: "193302", desc: "臺中市立普通型高中" },
  { code: "063401", desc: "臺中市立技術型高中（含進修部合併案例）" },
  { code: "070307", desc: "彰化縣國立普通型高中" },
  { code: "210305", desc: "臺南市國立普通型高中" },
  { code: "341402", desc: "私立技術型高中（邊界案例：缺乏校園本體照）" },
];

async function runAcceptance() {
  const index = getSchoolSearchIndex();
  console.log("=== 10 所真實學校維基百科 AI 自動搜尋驗收測試 ===");
  const report = [];

  for (const target of TARGET_SCHOOLS) {
    const school = index.find((s) => s.code === target.code);
    if (!school) {
      console.error(`找不到學校: ${target.code}`);
      continue;
    }

    console.log(`\n-----------------------------------------`);
    console.log(`測試學校: [${school.code}] ${school.name} (${target.desc})`);
    console.log(`縣市: ${school.city || "未知"} | 行政區: ${school.area || "未知"}`);

    const startTime = Date.now();
    const result = await searchWikipediaSchoolPhotos({
      code: school.code,
      name: school.name,
      city: school.city,
      area: school.area,
    });
    const elapsed = Date.now() - startTime;

    console.log(`條目配對結果: ${result.matchVerified ? "✅ 成功匹配" : "❌ 未匹配"} (${result.articleTitle || "無"})`);
    console.log(`條目網址: ${result.articleUrl || "無"}`);
    console.log(`候選照片數: ${result.candidateImages.length} 張 (耗時: ${elapsed}ms)`);

    const eligibleCount = result.candidateImages.filter((img) => img.eligibilityStatus === "eligible").length;
    const pendingCount = result.candidateImages.filter((img) => img.eligibilityStatus === "pending").length;
    const ineligibleCount = result.candidateImages.filter((img) => img.eligibilityStatus === "ineligible").length;

    console.log(`授權分佈: 🟢 可發布=${eligibleCount} | 🟠 待確認=${pendingCount} | 🔴 不可使用=${ineligibleCount}`);

    const bestPhoto = result.candidateImages[0] || null;
    if (bestPhoto) {
      console.log(`首選照片: ${bestPhoto.fileName}`);
      console.log(`  - 授權: ${bestPhoto.licenseName} (${bestPhoto.eligibilityStatus})`);
      console.log(`  - 作者: ${bestPhoto.author}`);
      console.log(`  - 來源頁: ${bestPhoto.filePageUrl}`);
      console.log(`  - 授權條款: ${bestPhoto.licenseUrl || "條款內嵌於頁面"}`);
    } else {
      console.log(`首選照片: 無合法候選校園照片`);
    }

    report.push({
      code: school.code,
      name: school.name,
      desc: target.desc,
      articleTitle: result.articleTitle,
      articleUrl: result.articleUrl,
      matchVerified: result.matchVerified,
      candidateCount: result.candidateImages.length,
      eligibleCount,
      pendingCount,
      ineligibleCount,
      bestPhoto: bestPhoto ? {
        fileName: bestPhoto.fileName,
        author: bestPhoto.author,
        licenseName: bestPhoto.licenseName,
        licenseUrl: bestPhoto.licenseUrl,
        eligibility: bestPhoto.eligibilityStatus,
        filePageUrl: bestPhoto.filePageUrl,
      } : null,
      status: result.status,
    });
  }

  console.log("\n=========================================");
  console.log("=== 10 校驗收匯總 JSON 報告 ===");
  console.log(JSON.stringify(report, null, 2));
}

runAcceptance().catch(console.error);
