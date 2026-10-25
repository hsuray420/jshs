import data from "../content/schools/generated/school-search-index.json";
import allData from "../content/schools/generated/all-schools-search-index.json";

export type SchoolSearchIndexEntry = (typeof data)[number];

const index = data as SchoolSearchIndexEntry[];
const allIndex = (allData as unknown as SchoolSearchIndexEntry[]) || index;
const byCode = new Map(allIndex.map((school) => [school.code, school]));

export const getSchoolSearchIndex = (): SchoolSearchIndexEntry[] => index;
export const getAllSchoolsSearchIndex = (): SchoolSearchIndexEntry[] => allIndex;
export const getSchoolSearchEntryByCode = (code: string): SchoolSearchIndexEntry | undefined => byCode.get(code);

