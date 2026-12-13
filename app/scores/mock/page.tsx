import type { Metadata } from "next";
import { FeatureHero } from "@/components/feature-hero";
import { MockExamWorkspace } from "@/components/mock-exam-workspace";
import { MockAnswerChecker } from "@/components/mock-answer-checker";
import { ScoreFeatureList } from "@/components/score-feature-entry";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getMemberSession } from "@/lib/member-auth";

export const metadata: Metadata = {
  title: "模擬考對答案與分數管理｜全國國中升學資訊網",
  description: "模擬考逐題對答案、標準答案速查與歷次模擬考成績管理；資料 100% 來自 mock_exam_answers.csv。",
  alternates: { canonical: "/scores/mock" },
};

export default async function MockScoresPage() {
  const isMember = Boolean(await getMemberSession());
  return (
    <main className="min-h-screen jshs-page-shell jshs-feature-mock-exam sp-page">
      <SiteHeader activeHref="/scores/mock" />
      <div className="sc-mock-workspace">
        <FeatureHero
          theme="mock-exam"
          eyebrow="模擬考"
          title="模擬考對答案"
          description="逐題對答案、查看標準答案速查表，並保存歷次模考分數；資料 100% 讀取自後台發布之 mock_exam_answers.csv。"
          illustration="score-history"
        />
        <MockAnswerChecker />
        <MockExamWorkspace isMember={isMember} />
        <ScoreFeatureList area="mock" />
      </div>
      <SiteFooter />
    </main>
  );
}
