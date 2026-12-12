import data from "../content/schools/generated/school-search-index.json" with { type: "json" };
import allData from "../content/schools/generated/all-schools-search-index.json" with { type: "json" };

export type SchoolSearchIndexEntry = (typeof data)[number] & {
  coverImage?: string;
};

const rawIndex = data as SchoolSearchIndexEntry[];
const rawAllIndex = (allData as unknown as SchoolSearchIndexEntry[]) || rawIndex;
const byCode = new Map(rawAllIndex.map((school) => [school.code, school]));

/**
 * Unifies regular day schools and their corresponding evening/continuing education (進修部) divisions into a single entity
 * for public search (/schools) and map (/schools/map).
 * Example: 國立/臺中市立豐原商業高級中等學校 + 進修部 -> 臺中市立豐原商業高級中等學校（含進修部）
 * In CSV files and raw records, both entries remain completely intact.
 */
export function unifyContinuingEducationSchools(list: readonly SchoolSearchIndexEntry[]): SchoolSearchIndexEntry[] {
  const codeMap = new Map<string, SchoolSearchIndexEntry>();
  const nameMap = new Map<string, SchoolSearchIndexEntry>();
  for (const s of list) {
    codeMap.set(s.code, s);
    nameMap.set(s.name, s);
  }
  const mergedNightCodes = new Set<string>();
  const updates = new Map<string, Partial<SchoolSearchIndexEntry>>();
  for (const s of list) {
    if (s.name.includes("進修部") || s.name.includes("進修學校")) {
      let dayCode = "";
      if (s.code.length >= 4) {
        if (s.code[3] === "B") dayCode = s.code.slice(0, 3) + "3" + s.code.slice(4);
        else if (s.code[3] === "C") dayCode = s.code.slice(0, 3) + "4" + s.code.slice(4);
      }
      let daySchool = dayCode ? codeMap.get(dayCode) : undefined;
      if (!daySchool) {
        const baseName = s.name
          .replace(/(附設)?進修部$/, "")
          .replace(/(附設)?高級(中等)?(農工職業|工業職業|商業職業|家事商業職業)?進修學校$/, "")
          .trim();
        daySchool =
          nameMap.get(baseName) ||
          list.find(
            (d) =>
              d.city === s.city &&
              d.code !== s.code &&
              (baseName === d.name || d.name.includes(baseName) || baseName.includes(d.name))
          );
      }
      if (daySchool && daySchool.code !== s.code) {
        mergedNightCodes.add(s.code);
        const existingUpdate = updates.get(daySchool.code) || {};
        const combinedDepts = Array.from(new Set([...(daySchool.departmentNames || []), ...(s.departmentNames || [])]));
        const combinedSchoolTypes = Array.from(new Set([...(daySchool.schoolTypes || []), ...(s.schoolTypes || []), "進修部"]));
        const unifiedName = daySchool.name.includes("進修部") ? daySchool.name : `${daySchool.name}（含進修部）`;
        const combinedSearchText = `${daySchool.normalizedSearchText || ""} ${s.code} ${s.name} 進修部 ${unifiedName}`.toLowerCase();
        const coverImage = daySchool.coverImage || s.coverImage || existingUpdate.coverImage;
        updates.set(daySchool.code, {
          ...existingUpdate,
          name: unifiedName,
          departmentNames: combinedDepts,
          schoolTypes: combinedSchoolTypes,
          normalizedSearchText: combinedSearchText,
          ...(coverImage ? { coverImage } : {}),
        });
      }
    }
  }
  return list
    .filter((s) => !mergedNightCodes.has(s.code))
    .map((s) => {
      const up = updates.get(s.code);
      return up ? { ...s, ...up } : s;
    });
}

const unifiedAllIndex = unifyContinuingEducationSchools(rawAllIndex);
const unifiedIndex = unifyContinuingEducationSchools(rawIndex);

export const getSchoolSearchIndex = (): SchoolSearchIndexEntry[] => unifiedIndex;
export const getAllSchoolsSearchIndex = (): SchoolSearchIndexEntry[] => unifiedAllIndex;
export const getRawAllSchoolsSearchIndex = (): SchoolSearchIndexEntry[] => rawAllIndex;
export const getSchoolSearchEntryByCode = (code: string): SchoolSearchIndexEntry | undefined => byCode.get(code);

