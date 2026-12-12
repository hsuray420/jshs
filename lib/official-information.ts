import admissionGuidesCsvCompiled from "../content/schools/generated/admission-guides.json" with { type: "json" };
import officialNewsCsvCompiled from "../content/schools/generated/official-news.json" with { type: "json" };
import districtMetadata from "../public/it_hs/district-metadata.json" with { type: "json" };
import { getSource } from "./source-registry";

export type OfficialInformationType = "guide" | "schedule" | "announcement" | "rule" | "platform" | "other";
export type OfficialInformationSourceType = "official_original" | "jshs_curated";
export type OfficialInformationRecord = Readonly<{
  id: string;
  title: string;
  issuer: string;
  district: string;
  schoolYear: string;
  dataSchoolYear: string;
  yearStatus: "current" | "previous_year_reference" | "pending";
  publishDate: string;
  updatedAt: string;
  type: OfficialInformationType;
  sourceId: string;
  sourceUrl: string;
  sourceType: OfficialInformationSourceType;
  summary: string;
}>;

// 1. Guides: 100% read from data/admission_guides.csv
const guides: readonly OfficialInformationRecord[] = admissionGuidesCsvCompiled.map((guide) => {
  const district = (districtMetadata.districts as Record<string, { sourceName: string; sourceUrl: string; updatedAt: string; academicYear: string }>)[guide.districtId] || {
    sourceName: guide.hostSchool || "招生委員會主辦學校",
    sourceUrl: guide.officialWebsite || "",
    updatedAt: "2026-08-30",
    academicYear: guide.academicYear || "115",
  };
  const sourceId = `guide-${guide.districtId}-115`;
  const source = getSource(sourceId);
  return {
    id: sourceId,
    title: `${guide.districtName}免試入學簡章`,
    issuer: guide.hostSchool || district.sourceName,
    district: guide.districtId,
    schoolYear: guide.academicYear || "115",
    dataSchoolYear: guide.academicYear || "115",
    yearStatus: "current",
    publishDate: "",
    updatedAt: district.updatedAt,
    type: "guide",
    sourceId,
    sourceUrl: source?.sourceDocumentPath || guide.brochurePdfUrl,
    sourceType: "official_original",
    summary: `官方原始簡章 PDF（${guide.updateStatus}）；由 ${guide.hostSchool || district.sourceName} 彙編發布。`,
  };
});

// 2. Announcements: 100% read from data/official_news.csv
const announcements: readonly OfficialInformationRecord[] = officialNewsCsvCompiled.map((news) => ({
  id: `news-${news.id}`,
  title: news.title,
  issuer: news.issuer || "教育部／國中教育會考主辦單位",
  district: news.district || "全國",
  schoolYear: "116",
  dataSchoolYear: "116",
  yearStatus: "current",
  publishDate: news.publishDate,
  updatedAt: news.publishDate,
  type: "announcement",
  sourceId: `official-news-${news.id}`,
  sourceUrl: news.officialUrl,
  sourceType: "official_original",
  summary: news.summary,
}));

// 3. Official Portals
const platforms: readonly OfficialInformationRecord[] = Object.entries(districtMetadata.districts).map(([code, district]) => ({
  id: `platform-${code}`,
  title: `${district.label}官方招生資訊入口`,
  issuer: district.sourceName,
  district: code,
  schoolYear: district.academicYear,
  dataSchoolYear: district.academicYear,
  yearStatus: "current",
  publishDate: "",
  updatedAt: district.updatedAt,
  type: "platform",
  sourceId: "official-portals-115",
  sourceUrl: district.sourceUrl,
  sourceType: "official_original",
  summary: "官方入口網站，不是單一公告紀錄。",
}));

export const officialInformationRecords: readonly OfficialInformationRecord[] = Object.freeze([
  ...announcements,
  ...guides,
  ...platforms,
]);

export const officialInformationTypes: readonly OfficialInformationType[] = ["announcement", "guide", "schedule", "rule", "platform", "other"];
export function getOfficialInformationRecords() { return officialInformationRecords; }
