import schedulesData from "../content/schools/generated/schedules.json" with { type: "json" };

// Authoritative schedule items from data/schedules.csv (e.g. ct-115-preference, ct-115-placement, ch-115-preference, ch-115-placement)
export type AdmissionScheduleStatus = "confirmed" | "pending" | "previous_year_reference" | "provisional";

export type AdmissionScheduleItem = {
  id: string;
  eventDate: string;
  title: string;
  description: string;
  status: AdmissionScheduleStatus;
  sourcePages: "I" | "II" | "i" | "ii" | "iii";
};

type RawScheduleRecord = {
  id: string;
  stage: string;
  title: string;
  startDate: string;
  endDate: string;
  eventDate: string;
  district: string;
  status: string;
  description: string;
};

const ALL_SCHEDULES: readonly RawScheduleRecord[] = schedulesData;

// 1. National schedules (district === "all" && status === "confirmed") read 100% from data/schedules.csv
export const nationalAdmissionSchedule: readonly AdmissionScheduleItem[] = Object.freeze(
  ALL_SCHEDULES.filter((item) => item.district === "all" && item.status === "confirmed").map((item) => ({
    id: item.id,
    eventDate: item.startDate || item.eventDate,
    title: item.title,
    description: item.description,
    status: (item.status as AdmissionScheduleStatus) || "confirmed",
    sourcePages: (item.id.includes("page-ii") || item.id.includes("day-2") ? "II" : "I") as "I" | "II" | "i" | "ii" | "iii",
  }))
);

// 2. Regional schedules read 100% from data/schedules.csv
const regionalMap: Record<string, AdmissionScheduleItem[]> = {};

for (const item of ALL_SCHEDULES) {
  if (item.district === "all") continue;
  if (!regionalMap[item.district]) {
    regionalMap[item.district] = [];
  }
  regionalMap[item.district].push({
    id: item.id,
    eventDate: item.startDate || item.eventDate,
    title: item.title,
    description: item.description,
    status: (item.status as AdmissionScheduleStatus) || "previous_year_reference",
    sourcePages: (item.id.includes("ch-115-report") || item.id.includes("ct-115-report") || item.id.includes("tyc-115-report") ? "II" : "I") as "I" | "II" | "i" | "ii" | "iii",
  });
}

export const districtAdmissionSchedules: Record<string, AdmissionScheduleItem[]> = regionalMap;

export function getDistrictAdmissionSchedule(district: string) {
  return districtAdmissionSchedules[district] ?? [];
}
