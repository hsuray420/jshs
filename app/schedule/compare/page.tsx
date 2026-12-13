import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "就學區比較｜升學日程｜全國國中升學資訊網", alternates: { canonical: "/schedule/compare" } };
export default function ScheduleComparePage() {
  redirect("/schedule/timeline");
}
