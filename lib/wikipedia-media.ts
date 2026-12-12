import { POPULAR_SCHOOL_ALIASES, normalizeSchoolSearch } from "./school-search.ts";

export type LicenseEligibility = "eligible" | "ineligible" | "pending";

export type WikipediaCandidateImage = {
  fileTitle: string;
  fileName: string;
  filePageUrl: string;
  sourceImageUrl: string;
  thumbnailUrl: string;
  width: number;
  height: number;
  mime: string;
  author: string;
  licenseName: string;
  licenseUrl: string;
  licenseGroup: "cc-by" | "cc-by-sa" | "cc0-pd" | "ineligible" | "pending";
  description: string;
  dateTime: string;
  relevanceScore: number;
  eligibilityStatus: LicenseEligibility;
  eligibilityReason: string;
  suggestedAttribution: string;
  isRecommendedCover: boolean;
};

export type WikipediaSearchResult = {
  schoolCode: string;
  schoolName: string;
  city: string;
  articleTitle: string | null;
  articleUrl: string | null;
  articlePageId: number | null;
  articleSnippet: string | null;
  matchVerified: boolean;
  matchConfidence: "high" | "medium" | "low" | "none";
  matchReason: string;
  status:
    | "found_photos"
    | "no_photos"
    | "no_article"
    | "identity_uncertain"
    | "error";
  errorMessage?: string;
  candidateImages: WikipediaCandidateImage[];
  searchedAt: string;
};

const USER_AGENT = "JSHS-SchoolMediaBot/1.0 (https://jshs.cc; admin@jshs.cc)";

/**
 * Strip HTML tags and decode basic HTML entities from Wikimedia wikitext/HTML responses
 */
export function cleanHtmlText(raw: string): string {
  if (!raw) return "";
  let text = raw.replace(/<[^>]*>/g, " ");
  text = text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ");
  return text.replace(/\s+/g, " ").trim();
}

/**
 * Evaluates license string and attributes against strict copyright guidelines.
 * Eligible: CC BY, CC BY-SA, CC0, Public Domain.
 * Ineligible: CC BY-NC (non-commercial only), CC BY-ND (no derivatives), Fair use (合理使用).
 * Pending: Missing author, missing license, or ambiguous terms.
 */
export function evaluateLicense(
  licenseName = "",
  author = "",
  licenseUrl = ""
): {
  group: "cc-by" | "cc-by-sa" | "cc0-pd" | "ineligible" | "pending";
  status: LicenseEligibility;
  reason: string;
} {
  const normLicense = (licenseName || "").trim().toUpperCase();
  const normUrl = (licenseUrl || "").trim().toLowerCase();
  const normAuthor = (author || "").trim();

  // Ineligible licenses (prohibit commercial or derivative usage, or fair use)
  if (
    normLicense.includes("-NC") ||
    normLicense.includes("NONCOMMERCIAL") ||
    normLicense.includes("非商業") ||
    normUrl.includes("/by-nc")
  ) {
    return {
      group: "ineligible",
      status: "ineligible",
      reason: "CC BY-NC 限制非商業用途，不符合全站自由分發規範，嚴禁自動發布",
    };
  }

  if (
    normLicense.includes("-ND") ||
    normLicense.includes("NODERIVS") ||
    normLicense.includes("禁止改作") ||
    normUrl.includes("/by-nd")
  ) {
    return {
      group: "ineligible",
      status: "ineligible",
      reason: "CC BY-ND 禁止改作，無法裁切或調整尺寸適配介面版面，嚴禁自動發布",
    };
  }

  if (
    normLicense.includes("FAIR USE") ||
    normLicense.includes("FAIRUSE") ||
    normLicense.includes("合理使用") ||
    normLicense.includes("ALL RIGHTS RESERVED")
  ) {
    return {
      group: "ineligible",
      status: "ineligible",
      reason: "非自由版權素材／合理使用檔案，不得直接重新託管或公開使用",
    };
  }

  // CC0 and Public Domain
  if (
    normLicense.includes("CC0") ||
    normLicense.includes("PUBLIC DOMAIN") ||
    normLicense.includes("公有領域") ||
    normLicense.startsWith("PD") ||
    normLicense.includes("PD-") ||
    normUrl.includes("/publicdomain") ||
    normUrl.includes("/zero")
  ) {
    return {
      group: "cc0-pd",
      status: "eligible",
      reason: "公有領域 (Public Domain) / CC0 授權，可自由利用",
    };
  }

  // CC BY-SA (ShareAlike)
  if (
    normLicense.includes("CC BY-SA") ||
    normLicense.includes("CC-BY-SA") ||
    normUrl.includes("/by-sa")
  ) {
    if (!author || author === "Unknown" || author === "佚名") {
      return {
        group: "pending",
        status: "pending",
        reason: "授權為 CC BY-SA 但缺乏明確作者署名資料，需待人工核對",
      };
    }
    return {
      group: "cc-by-sa",
      status: "eligible",
      reason: "CC BY-SA 姓名標示-相同方式分享，署名資訊完整，符合發布規則",
    };
  }

  // CC BY (Attribution)
  if (
    normLicense.includes("CC BY") ||
    normLicense.includes("CC-BY") ||
    normUrl.includes("/licenses/by/")
  ) {
    if (!author || author === "Unknown" || author === "佚名") {
      return {
        group: "pending",
        status: "pending",
        reason: "授權為 CC BY 但缺乏明確作者署名資料，需待人工核對",
      };
    }
    return {
      group: "cc-by",
      status: "eligible",
      reason: "CC BY 姓名標示，署名資訊完整，符合發布規則",
    };
  }

  // GFDL
  if (normLicense.includes("GFDL")) {
    return {
      group: "cc-by-sa",
      status: "eligible",
      reason: "GNU 自由文檔許可證 (GFDL)，符合發布條件",
    };
  }

  // License missing or unverified
  return {
    group: "pending",
    status: "pending",
    reason: normLicense ? `授權條件待確認（${licenseName}）` : "未取得有效授權條款資料，標記為待確認",
  };
}

/**
 * Generate comprehensive search variants for a school to query Wikipedia
 */
export function buildWikipediaQueries(
  schoolName: string,
  city = "",
  area = "",
  schoolCode = ""
): string[] {
  const queries: string[] = [];
  const added = new Set<string>();

  const add = (q: string) => {
    const trimmed = q.trim();
    if (trimmed && !added.has(trimmed)) {
      added.add(trimmed);
      queries.push(trimmed);
    }
  };

  // Clean base name without parenthesis
  const cleanName = schoolName
    .replace(/[（(]含進修部[）)]/g, "")
    .replace(/[（(]進修部[）)]/g, "")
    .trim();

  // Strip prefix (市立, 縣立, 國立, 私立)
  const coreBase = cleanName.replace(/^(市立|縣立|國立|私立)/, "");

  if (city && area) {
    add(`${city}${area}${coreBase}`);
  }

  // 1. Full formal name with City prefix (Highest priority)
  if (city) {
    if (cleanName.startsWith("市立") || cleanName.startsWith("縣立")) {
      add(`${city}立${coreBase}`);
    } else if (cleanName.startsWith("私立")) {
      add(`${city}私立${coreBase}`);
    } else if (cleanName.startsWith("國立")) {
      add(cleanName);
    } else {
      add(`${city}${cleanName}`);
    }
  }

  // 2. Specific dictionary aliases or expansions
  if (cleanName.includes("建國中學") || cleanName.includes("建中")) {
    add("臺北市立建國高級中學");
  }
  if (cleanName.includes("北一女") || cleanName.includes("第一女")) {
    add("臺北市立第一女子高級中學");
  }
  if (cleanName.includes("師大附中") || cleanName.includes("師範大學附屬")) {
    add("國立臺灣師範大學附屬高級中學");
  }
  if (cleanName.includes("板橋高中")) {
    add("新北市立板橋高級中學");
  }
  if (cleanName.includes("武陵高中") || cleanName.includes("武陵")) {
    add("桃園市立武陵高級中學");
    add("桃園市立武陵高級中等學校");
  }
  if (cleanName.includes("中壢高中")) {
    add("國立中央大學附屬中壢高級中學");
  }
  if (cleanName.includes("中一中") || cleanName.includes("臺中一中") || cleanName.includes("臺中第一")) {
    add("臺中市立臺中第一高級中等學校");
  }
  if (cleanName.includes("中女中") || cleanName.includes("臺中女中") || cleanName.includes("臺中女子")) {
    add("臺中市立臺中女子高級中等學校");
  }
  if (cleanName.includes("豐原商業") || cleanName.includes("豐原高商")) {
    add("臺中市立豐原高級商業中等學校");
    add("國立豐原高級商業職業學校");
  }
  if (cleanName.includes("彰化高中") || cleanName.includes("彰中")) {
    add("國立彰化高級中學");
  }
  if (cleanName.includes("彰化女中") || cleanName.includes("彰女")) {
    add("國立彰化女子高級中學");
  }
  if (cleanName.includes("臺南一中") || cleanName.includes("南一中") || cleanName.includes("臺南第一")) {
    add("國立臺南第一高級中學");
  }
  if (cleanName.includes("臺南女中") || cleanName.includes("南女中") || cleanName.includes("臺南女子")) {
    add("國立臺南女子高級中學");
  }
  if (cleanName.includes("高雄中學") || cleanName.includes("雄中") || cleanName.includes("高雄高級")) {
    add("高雄市立高雄高級中學");
  }
  if (cleanName.includes("稻江護家")) {
    add("臺北市私立稻江高級護理家事職業學校");
  }
  if (cleanName.includes("奎山")) {
    add("臺北市私立奎山實驗高級中學");
  }

  // 3. Known aliases from system dictionary
  if (schoolCode && POPULAR_SCHOOL_ALIASES[schoolCode]) {
    for (const alias of POPULAR_SCHOOL_ALIASES[schoolCode]) {
      add(alias);
      if (city && !alias.startsWith(city)) {
        add(`${city}${alias}`);
      }
    }
  }

  // 4. Normalized variations: 高中 -> 高級中學, 中學 -> 高級中學
  if (cleanName.endsWith("高中")) {
    add(cleanName.replace(/高中$/, "高級中學"));
    if (city) add(`${city}立${coreBase.replace(/高中$/, "高級中學")}`);
  }
  if (cleanName.endsWith("中學") && !cleanName.endsWith("高級中學") && !cleanName.endsWith("中等學校")) {
    add(cleanName.replace(/中學$/, "高級中學"));
  }
  if (cleanName.endsWith("高級中等學校")) {
    add(cleanName.replace(/高級中等學校$/, "高級中學"));
  }
  if (cleanName.endsWith("高工")) {
    add(cleanName.replace(/高工$/, "高級工業職業學校"));
  }
  if (cleanName.endsWith("高商") || cleanName.endsWith("商職")) {
    add(cleanName.replace(/(高商|商職)$/, "高級商業職業學校"));
    add(cleanName.replace(/(高商|商職)$/, "高級商業中等學校"));
  }
  if (cleanName.endsWith("家商")) {
    add(cleanName.replace(/家商$/, "高級家事商業職業學校"));
  }
  if (cleanName.endsWith("農工")) {
    add(cleanName.replace(/農工$/, "高級農工職業學校"));
  }

  // 5. Fallback clean name
  add(cleanName);

  return queries;
}

/**
 * Check if article title is an incident, building, or non-institution article
 */
function isDisallowedArticleTitle(title: string): boolean {
  return /事件|自殺|火災|命案|弊案|爭議|醜聞|校長|校友列表|社團|列表/.test(title);
}

/**
 * Filter out non-campus files (icons, flags, maps, logos, emblems)
 */
function isDisallowedFileName(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  // Extensions to exclude
  if (
    lower.endsWith(".svg") ||
    lower.endsWith(".gif") ||
    lower.endsWith(".ogg") ||
    lower.endsWith(".ogv") ||
    lower.endsWith(".pdf")
  ) {
    return true;
  }
  // Disallowed icon/logo keywords
  const disallowedPatterns = [
    "ambox",
    "commons-logo",
    "edit-",
    "emblem",
    "logo",
    "map_of",
    "map of",
    "locator_map",
    "blank_map",
    "taiwan_icon",
    "crystal_clear",
    "symbol_",
    "folder",
    "arrow",
    "icon",
    "flag_of",
    "sign_",
    "badge",
    "seal_of",
    "coat_of_arms",
    "taiwan-icon",
    "confusion_grey",
    "nuvola",
    "pog.svg",
    "tango",
  ];
  return disallowedPatterns.some((p) => lower.includes(p));
}

/**
 * Score candidate photo relevance for high school campus cover
 */
function computeRelevanceScore(
  fileName: string,
  description: string,
  width: number,
  height: number,
  eligibility: LicenseEligibility
): number {
  let score = 50;
  const combined = `${fileName} ${description}`.toLowerCase();

  // High-value campus features
  if (/校門|大門|校門口|正面|front gate|main gate|campus entrance|entrance/.test(combined)) score += 35;
  if (/校舍|教學大樓|行政大樓|紅樓|鐘樓|圖書館|全景|校景|campus|school building/.test(combined)) score += 25;
  if (/操場|運動場|司令台|禮堂|活動中心/.test(combined)) score += 15;

  // Penalize non-building / portrait photos
  if (/畢業典禮|頒獎|致詞|演講|會議|活動|簽約|合影|學生照/.test(combined)) score -= 20;
  if (/室內|走廊|黑板|課桌椅|實驗室內部/.test(combined)) score -= 10;

  // Resolution bonus
  if (width >= 1200 && height >= 800) score += 15;
  else if (width >= 800 && height >= 500) score += 10;
  else if (width < 500 || height < 300) score -= 20;

  // Aspect ratio bonus: landscape 16:9 ~ 4:3 preferred for cover cards
  const ratio = width / (height || 1);
  if (ratio >= 1.2 && ratio <= 1.8) score += 10;

  // License priority
  if (eligibility === "eligible") score += 25;
  else if (eligibility === "pending") score -= 10;
  else score -= 60;

  return Math.max(0, score);
}

/**
 * Search Wikipedia and Wikimedia Commons for genuine school photos
 */
export async function searchWikipediaSchoolPhotos(school: {
  code: string;
  name: string;
  city?: string;
  area?: string;
}): Promise<WikipediaSearchResult> {
  const searchedAt = new Date().toISOString();
  const city = school.city || "";
  const queries = buildWikipediaQueries(school.name, city, school.area, school.code);

  let verifiedArticleTitle: string | null = null;
  let articlePageId: number | null = null;
  let articleSnippet: string | null = null;
  let matchConfidence: WikipediaSearchResult["matchConfidence"] = "none";
  let matchReason = "未找到相關維基百科條目";

  // Step 1: Find matching Wikipedia article
  for (const q of queries) {
    try {
      const searchUrl = `https://zh.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        q
      )}&format=json&utf8=1`;
      const searchRes = await fetch(searchUrl, {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(6000),
      });
      if (!searchRes.ok) continue;
      const searchData = (await searchRes.json()) as {
        query?: {
          search?: Array<{ pageid: number; title: string; snippet: string }>;
        };
      };
      const hits = searchData?.query?.search || [];
      if (!hits.length) continue;

      // Validate top hits against school identity and generated queries
      for (const hit of hits.slice(0, 5)) {
        if (isDisallowedArticleTitle(hit.title)) continue;

        const titleNorm = normalizeSchoolSearch(hit.title);
        const nameNorm = normalizeSchoolSearch(school.name.replace(/[（(]含進修部[）)]/g, ""));
        const snippetNorm = normalizeSchoolSearch(hit.snippet);

        // Discard disambiguation pages
        if (hit.title.includes("(消歧義)") || hit.title.includes("（消歧義）")) continue;

        const isEducationalInstitution = /中學|高中|學校|職校|家商|高職|工職|商職|附中|女中/.test(hit.title);
        if (!isEducationalInstitution) continue;

        // Check if hit matches any of our targeted queries
        let matchedTargetQuery = "";
        for (const targetQuery of queries) {
          const tNorm = normalizeSchoolSearch(targetQuery);
          if (titleNorm === tNorm || titleNorm.startsWith(tNorm) || tNorm.startsWith(titleNorm)) {
            matchedTargetQuery = targetQuery;
            break;
          }
        }

        if (matchedTargetQuery) {
          verifiedArticleTitle = hit.title;
          articlePageId = hit.pageid;
          articleSnippet = cleanHtmlText(hit.snippet);
          matchConfidence = "high";
          matchReason = `條目標題「${hit.title}」符合校名檢索目標「${matchedTargetQuery}」`;
          break;
        }

        // Exact or super-strong title match with raw school name
        if (titleNorm.includes(nameNorm) || nameNorm.includes(titleNorm)) {
          verifiedArticleTitle = hit.title;
          articlePageId = hit.pageid;
          articleSnippet = cleanHtmlText(hit.snippet);
          matchConfidence = "high";
          matchReason = `條目標題「${hit.title}」與學校名稱高度吻合`;
          break;
        }

        // Core name match with city confirmation
        const coreName = nameNorm
          .replace(/^(臺北市|新北市|桃園市|臺中市|臺南市|高雄市|基隆市|新竹市|嘉義市|彰化縣|南投縣|雲林縣|嘉義縣|屏東縣|宜蘭縣|花蓮縣|臺東縣|澎湖縣|金門縣|連江縣)/, "")
          .replace(/^(國立|市立|縣立|私立)/, "");

        const hasCityMatch = city ? hit.title.includes(city) || snippetNorm.includes(city) : true;

        if (coreName.length >= 2 && titleNorm.includes(coreName) && hasCityMatch) {
          verifiedArticleTitle = hit.title;
          articlePageId = hit.pageid;
          articleSnippet = cleanHtmlText(hit.snippet);
          matchConfidence = "medium";
          matchReason = `條目標題「${hit.title}」符合校名核心詞「${coreName}」及縣市「${city}」`;
          break;
        }
      }

      if (verifiedArticleTitle) break;
    } catch (err) {
      console.warn("Wikipedia search query failed for:", q, err);
    }
  }

  if (!verifiedArticleTitle) {
    return {
      schoolCode: school.code,
      schoolName: school.name,
      city,
      articleTitle: null,
      articleUrl: null,
      articlePageId: null,
      articleSnippet: null,
      matchVerified: false,
      matchConfidence: "none",
      matchReason,
      status: "no_article",
      candidateImages: [],
      searchedAt,
    };
  }

  const articleUrl = `https://zh.wikipedia.org/wiki/${encodeURIComponent(verifiedArticleTitle)}`;

  // Step 2: Fetch images from the article page
  const rawFileTitles: string[] = [];
  try {
    const pageUrl = `https://zh.wikipedia.org/w/api.php?action=query&prop=pageimages|images&titles=${encodeURIComponent(
      verifiedArticleTitle
    )}&pithumbsize=1200&piprop=original|thumbnail|name&imlimit=60&format=json&utf8=1`;
    const pageRes = await fetch(pageUrl, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(7000),
    });
    if (pageRes.ok) {
      const pageData = (await pageRes.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              pageimage?: string;
              images?: Array<{ title: string }>;
            }
          >;
        };
      };
      const pageObj = Object.values(pageData?.query?.pages || {})[0];
      if (pageObj?.pageimage) {
        rawFileTitles.push(`File:${pageObj.pageimage}`);
      }
      if (Array.isArray(pageObj?.images)) {
        for (const img of pageObj.images) {
          rawFileTitles.push(img.title);
        }
      }
    }
  } catch (err) {
    console.warn("Failed to get images list from article:", verifiedArticleTitle, err);
  }

  // Deduplicate and filter out obvious non-photo files
  const filteredTitles = Array.from(new Set(rawFileTitles)).filter(
    (title) => !isDisallowedFileName(title)
  );

  if (!filteredTitles.length) {
    return {
      schoolCode: school.code,
      schoolName: school.name,
      city,
      articleTitle: verifiedArticleTitle,
      articleUrl,
      articlePageId,
      articleSnippet,
      matchVerified: true,
      matchConfidence,
      matchReason,
      status: "no_photos",
      candidateImages: [],
      searchedAt,
    };
  }

  // Step 3: Fetch image metadata & license info from Wikimedia Commons
  const candidateImages: WikipediaCandidateImage[] = [];

  // Batch query up to 10 image files to Wikimedia Commons
  const filesToQuery = filteredTitles.slice(0, 10);
  try {
    const commonsUrl = `https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo&titles=${encodeURIComponent(
      filesToQuery.join("|")
    )}&iiprop=url|size|extmetadata|mime&format=json&utf8=1`;

    const commonsRes = await fetch(commonsUrl, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(9000),
    });

    if (commonsRes.ok) {
      const commonsData = (await commonsRes.json()) as {
        query?: {
          pages?: Record<
            string,
            {
              title: string;
              missing?: string;
              imageinfo?: Array<{
                url?: string;
                descriptionurl?: string;
                width?: number;
                height?: number;
                size?: number;
                mime?: string;
                extmetadata?: Record<string, { value?: string }>;
              }>;
            }
          >;
        };
      };

      const pages = Object.values(commonsData?.query?.pages || {});
      for (const page of pages) {
        if (page.missing !== undefined || !page.imageinfo?.length) continue;
        const info = page.imageinfo[0];
        const ext = info.extmetadata || {};

        const directUrl = info.url || "";
        if (!directUrl || !directUrl.startsWith("http")) continue;

        // Extract metadata fields
        const rawArtist = ext.Artist?.value || ext.Credit?.value || "";
        const author = cleanHtmlText(rawArtist) || "維基共享資源貢獻者";

        const rawLicense =
          ext.LicenseShortName?.value ||
          ext.UsageTerms?.value ||
          ext.License?.value ||
          "";
        const licenseName = cleanHtmlText(rawLicense) || "待確認";
        const licenseUrl = ext.LicenseUrl?.value || "";

        const rawDesc = ext.ImageDescription?.value || ext.ObjectName?.value || "";
        const description = cleanHtmlText(rawDesc);

        const dateTime =
          ext.DateTimeOriginal?.value || ext.DateTime?.value || "";

        const width = info.width || 0;
        const height = info.height || 0;
        const mime = info.mime || "image/jpeg";
        const filePageUrl =
          info.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title)}`;

        // Evaluate license
        const evalResult = evaluateLicense(licenseName, author, licenseUrl);

        // Calculate relevance
        const relevance = computeRelevanceScore(
          page.title,
          description,
          width,
          height,
          evalResult.status
        );

        // Suggested legal attribution text
        const suggestedAttribution = `${author} · ${licenseName || "CC"} · 維基共享資源`;

        candidateImages.push({
          fileTitle: page.title,
          fileName: page.title.replace(/^File:/, ""),
          filePageUrl,
          sourceImageUrl: directUrl,
          thumbnailUrl: directUrl,
          width,
          height,
          mime,
          author,
          licenseName,
          licenseUrl,
          licenseGroup: evalResult.group,
          description,
          dateTime,
          relevanceScore: relevance,
          eligibilityStatus: evalResult.status,
          eligibilityReason: evalResult.reason,
          suggestedAttribution,
          isRecommendedCover: false,
        });
      }
    }
  } catch (err) {
    console.warn("Wikimedia Commons batch query failed:", err);
  }

  // If no candidate from Commons, check zh.wikipedia local files
  if (candidateImages.length === 0 && filesToQuery.length > 0) {
    try {
      const localUrl = `https://zh.wikipedia.org/w/api.php?action=query&prop=imageinfo&titles=${encodeURIComponent(
        filesToQuery.join("|")
      )}&iiprop=url|size|extmetadata|mime&format=json&utf8=1`;
      const localRes = await fetch(localUrl, {
        headers: { "User-Agent": USER_AGENT },
        signal: AbortSignal.timeout(9000),
      });
      if (localRes.ok) {
        const localData = (await localRes.json()) as {
          query?: {
            pages?: Record<
              string,
              {
                title: string;
                missing?: string;
                imageinfo?: Array<{
                  url?: string;
                  descriptionurl?: string;
                  width?: number;
                  height?: number;
                  size?: number;
                  mime?: string;
                  extmetadata?: Record<string, { value?: string }>;
                }>;
              }
            >;
          };
        };
        const pages = Object.values(localData?.query?.pages || {});
        for (const page of pages) {
          if (page.missing !== undefined || !page.imageinfo?.length) continue;
          const info = page.imageinfo[0];
          const ext = info.extmetadata || {};
          const directUrl = info.url || "";
          if (!directUrl || !directUrl.startsWith("http")) continue;

          const rawArtist = ext.Artist?.value || ext.Credit?.value || "";
          const author = cleanHtmlText(rawArtist) || "維基百科貢獻者";
          const rawLicense = ext.LicenseShortName?.value || ext.UsageTerms?.value || ext.License?.value || "";
          const licenseName = cleanHtmlText(rawLicense) || "待確認";
          const licenseUrl = ext.LicenseUrl?.value || "";
          const description = cleanHtmlText(ext.ImageDescription?.value || ext.ObjectName?.value || "");
          const dateTime = ext.DateTimeOriginal?.value || ext.DateTime?.value || "";
          const width = info.width || 0;
          const height = info.height || 0;
          const mime = info.mime || "image/jpeg";
          const filePageUrl = info.descriptionurl || `https://zh.wikipedia.org/wiki/${encodeURIComponent(page.title)}`;

          const evalResult = evaluateLicense(licenseName, author, licenseUrl);
          const relevance = computeRelevanceScore(page.title, description, width, height, evalResult.status);
          const suggestedAttribution = `${author} · ${licenseName || "CC"} · 維基百科`;

          candidateImages.push({
            fileTitle: page.title,
            fileName: page.title.replace(/^File:/, ""),
            filePageUrl,
            sourceImageUrl: directUrl,
            thumbnailUrl: directUrl,
            width,
            height,
            mime,
            author,
            licenseName,
            licenseUrl,
            licenseGroup: evalResult.group,
            description,
            dateTime,
            relevanceScore: relevance,
            eligibilityStatus: evalResult.status,
            eligibilityReason: evalResult.reason,
            suggestedAttribution,
            isRecommendedCover: false,
          });
        }
      }
    } catch (err) {
      console.warn("zh.wikipedia local batch query failed:", err);
    }
  }

  // Sort candidate images by score
  candidateImages.sort((a, b) => b.relevanceScore - a.relevanceScore);

  if (candidateImages.length > 0 && candidateImages[0].eligibilityStatus === "eligible") {
    candidateImages[0].isRecommendedCover = true;
  }

  return {
    schoolCode: school.code,
    schoolName: school.name,
    city,
    articleTitle: verifiedArticleTitle,
    articleUrl,
    articlePageId,
    articleSnippet,
    matchVerified: true,
    matchConfidence,
    matchReason,
    status: candidateImages.length > 0 ? "found_photos" : "no_photos",
    candidateImages,
    searchedAt,
  };
}
