import { readFile, writeFile } from "node:fs/promises";
import { existsSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { parseCsvRows } from "./school-catalog.mjs";
import { formatSchoolPhotoToCsvRow } from "./csv-data-registry";

const CSV_HEADER = "school_code,school_name,image_url,thumbnail_url,author_name,license_name,license_url,source_type,source_article_url,source_file_page_url,modification_notes,verification_status,publication_status,updated_at";

async function findSchoolRegionDirectory(schoolCode: string): Promise<string | null> {
  const root = process.cwd();
  const regionsDir = resolve(root, "content/schools/regions");
  if (!existsSync(regionsDir)) return null;
  const folders = readdirSync(regionsDir);
  for (const folder of folders) {
    const dir = resolve(regionsDir, folder);
    try {
      const files = readdirSync(dir);
      for (const file of files) {
        if (file.endsWith(".csv") && file !== "school-photos.csv") {
          const raw = await readFile(resolve(dir, file), "utf8");
          if (raw.includes(schoolCode)) {
            return dir;
          }
        }
      }
    } catch {}
  }
  return null;
}

export type SchoolPhotoRecord = {
  school_code: string;
  school_name: string;
  image_url: string;
  thumbnail_url?: string;
  author_name: string;
  license_name: string;
  license_url?: string;
  source_type?: string;
  source_article_url?: string;
  source_file_page_url?: string;
  modification_notes?: string;
  verification_status?: string;
  publication_status?: string;
  updated_at?: string;
};

/**
 * Upsert a school photo record into data/school_photos.csv and synchronize compiled artifacts.
 */
export async function syncSchoolPhotoToCsv(photo: SchoolPhotoRecord): Promise<void> {
  const root = process.cwd();
  const csvPath = resolve(root, "data/school_photos.csv");
  const jsonPath1 = resolve(root, "content/schools/generated/school-photos.json");
  const jsonPath2 = resolve(root, "public/data/school-photos.json");

  let rows: string[][] = [];
  if (existsSync(csvPath)) {
    try {
      const raw = await readFile(csvPath, "utf8");
      rows = parseCsvRows(raw);
    } catch {
      rows = [];
    }
  }

  // Find header and existing rows
  let headers = rows[0]?.map((h) => h.replace(/^\uFEFF/, "").trim()) || [];
  if (headers.length === 0 || !headers.includes("school_code")) {
    headers = CSV_HEADER.split(",");
    rows = [headers];
  }

  const codeIdx = headers.indexOf("school_code");
  const dataRows = rows.slice(1).filter((r) => r.some(Boolean));

  // Check if school_code exists
  let found = false;
  const newRowParsed = parseCsvRows(formatSchoolPhotoToCsvRow(photo))[0];

  const updatedRows = dataRows.map((row) => {
    if (row[codeIdx]?.trim() === photo.school_code.trim()) {
      found = true;
      return newRowParsed;
    }
    return row;
  });

  if (!found) {
    updatedRows.push(newRowParsed);
  }

  // Rebuild CSV text
  const escapeVal = (v: string | undefined | null) => {
    if (!v) return '""';
    return `"${String(v).replace(/"/g, '""')}"`;
  };

  const csvLines = [
    CSV_HEADER,
    ...updatedRows.map((r) => r.map(escapeVal).join(",")),
  ];
  const newCsvContent = csvLines.join("\n") + "\n";

  try {
    await writeFile(csvPath, newCsvContent, "utf8");
  } catch (err) {
    console.warn("Failed to write to data/school_photos.csv (read-only environment):", err);
    return;
  }

  // Also sync to regional school-photos.csv
  try {
    const regionDir = await findSchoolRegionDirectory(photo.school_code);
    if (regionDir) {
      const regCsvPath = resolve(regionDir, "school-photos.csv");
      let regRows: string[][] = [];
      if (existsSync(regCsvPath)) {
        try {
          const raw = await readFile(regCsvPath, "utf8");
          regRows = parseCsvRows(raw);
        } catch {}
      }
      let regHeaders = regRows[0]?.map((h) => h.replace(/^\uFEFF/, "").trim()) || [];
      if (regHeaders.length === 0 || !regHeaders.includes("school_code")) {
        regHeaders = CSV_HEADER.split(",");
        regRows = [regHeaders];
      }
      const regCodeIdx = regHeaders.indexOf("school_code");
      const regDataRows = regRows.slice(1).filter((r) => r.some(Boolean));
      let regFound = false;
      const regUpdatedRows = regDataRows.map((r) => {
        if (r[regCodeIdx]?.trim() === photo.school_code.trim()) {
          regFound = true;
          return newRowParsed;
        }
        return r;
      });
      if (!regFound) {
        regUpdatedRows.push(newRowParsed);
      }
      const regCsvLines = [
        CSV_HEADER,
        ...regUpdatedRows.map((r) => r.map(escapeVal).join(",")),
      ];
      await writeFile(regCsvPath, regCsvLines.join("\n") + "\n", "utf8");
    }
  } catch (err) {
    console.warn("Failed to write to regional school-photos.csv:", err);
  }

  // Synchronize compiled JSON
  try {
    const map: Record<string, unknown> = {};
    const list: unknown[] = [];
    for (const row of updatedRows) {
      const code = row[codeIdx]?.trim();
      if (!code) continue;
      const item = {
        schoolCode: code,
        schoolName: row[headers.indexOf("school_name")] || "",
        imageUrl: row[headers.indexOf("image_url")] || "",
        thumbnailUrl: row[headers.indexOf("thumbnail_url")] || "",
        authorName: row[headers.indexOf("author_name")] || "",
        licenseName: row[headers.indexOf("license_name")] || "",
        licenseUrl: row[headers.indexOf("license_url")] || "",
        sourceType: row[headers.indexOf("source_type")] || "wikimedia-commons",
        sourceArticleUrl: row[headers.indexOf("source_article_url")] || "",
        sourceFilePageUrl: row[headers.indexOf("source_file_page_url")] || "",
        modificationNotes: row[headers.indexOf("modification_notes")] || "",
        verificationStatus: row[headers.indexOf("verification_status")] || "verified",
        publicationStatus: row[headers.indexOf("publication_status")] || "published",
        updatedAt: row[headers.indexOf("updated_at")] || new Date().toISOString(),
      };
      map[code] = item;
      list.push(item);
    }
    const jsonStr = JSON.stringify({ map, list }, null, 2) + "\n";
    await writeFile(jsonPath1, jsonStr, "utf8");
    if (existsSync(resolve(root, "public/data"))) {
      await writeFile(jsonPath2, jsonStr, "utf8");
    }
  } catch (err) {
    console.warn("Failed to update compiled school-photos.json:", err);
  }
}

/**
 * Remove a school photo record from data/school_photos.csv
 */
export async function removeSchoolPhotoFromCsv(schoolCode: string): Promise<void> {
  const root = process.cwd();
  const csvPath = resolve(root, "data/school_photos.csv");
  const jsonPath1 = resolve(root, "content/schools/generated/school-photos.json");

  if (!existsSync(csvPath)) return;

  try {
    const raw = await readFile(csvPath, "utf8");
    const rows = parseCsvRows(raw);
    if (rows.length <= 1) return;

    const headers = rows[0].map((h) => h.replace(/^\uFEFF/, "").trim());
    const codeIdx = headers.indexOf("school_code");
    if (codeIdx === -1) return;

    const filteredRows = rows.slice(1).filter((r) => r[codeIdx]?.trim() !== schoolCode.trim());

    const escapeVal = (v: string | undefined | null) => {
      if (!v) return '""';
      return `"${String(v).replace(/"/g, '""')}"`;
    };

    const csvLines = [
      CSV_HEADER,
      ...filteredRows.map((r) => r.map(escapeVal).join(",")),
    ];
    await writeFile(csvPath, csvLines.join("\n") + "\n", "utf8");

    // Also remove from regional school-photos.csv
    try {
      const regionDir = await findSchoolRegionDirectory(schoolCode);
      if (regionDir) {
        const regCsvPath = resolve(regionDir, "school-photos.csv");
        if (existsSync(regCsvPath)) {
          const regRaw = await readFile(regCsvPath, "utf8");
          const regRows = parseCsvRows(regRaw);
          if (regRows.length > 1) {
            const regHeaders = regRows[0].map((h) => h.replace(/^\uFEFF/, "").trim());
            const regCodeIdx = regHeaders.indexOf("school_code");
            if (regCodeIdx !== -1) {
              const regFiltered = regRows.slice(1).filter((r) => r[regCodeIdx]?.trim() !== schoolCode.trim());
              const regCsvLines = [
                CSV_HEADER,
                ...regFiltered.map((r) => r.map(escapeVal).join(",")),
              ];
              await writeFile(regCsvPath, regCsvLines.join("\n") + "\n", "utf8");
            }
          }
        }
      }
    } catch (err) {
      console.warn("Failed to remove from regional school-photos.csv:", err);
    }

    // Rebuild JSON
    const map: Record<string, unknown> = {};
    const list: unknown[] = [];
    for (const row of filteredRows) {
      const code = row[codeIdx]?.trim();
      if (!code) continue;
      const item = {
        schoolCode: code,
        schoolName: row[headers.indexOf("school_name")] || "",
        imageUrl: row[headers.indexOf("image_url")] || "",
        thumbnailUrl: row[headers.indexOf("thumbnail_url")] || "",
        authorName: row[headers.indexOf("author_name")] || "",
        licenseName: row[headers.indexOf("license_name")] || "",
        licenseUrl: row[headers.indexOf("license_url")] || "",
        sourceType: row[headers.indexOf("source_type")] || "wikimedia-commons",
        sourceArticleUrl: row[headers.indexOf("source_article_url")] || "",
        sourceFilePageUrl: row[headers.indexOf("source_file_page_url")] || "",
        modificationNotes: row[headers.indexOf("modification_notes")] || "",
        verificationStatus: row[headers.indexOf("verification_status")] || "verified",
        publicationStatus: row[headers.indexOf("publication_status")] || "published",
        updatedAt: row[headers.indexOf("updated_at")] || new Date().toISOString(),
      };
      map[code] = item;
      list.push(item);
    }
    await writeFile(jsonPath1, JSON.stringify({ map, list }, null, 2) + "\n", "utf8");
  } catch (err) {
    console.warn("Failed to remove from school_photos.csv:", err);
  }
}
