import type { Metadata } from "next";
import { listPublishedContent, parseContentBody } from "../../../../../db/content-store";
import { FeatureHero } from "../../../../../components/feature-hero";
import { MockAnswerWorkspace, type MockAnswerQuestion } from "../../../../../components/mock-answer-workspace";
import { MockScoreEmptyState } from "../../../../../components/mock-score-empty-state";
import { SiteFooter } from "../../../../../components/site-footer";
import { SiteHeader } from "../../../../../components/site-header";
import mockAnswersData from "../../../../../content/schools/generated/mock-exam-answers.json";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "模擬考對答案｜全國國中升學資訊網", robots: { index: false, follow: false } };

type SourceBody = { questions?: MockAnswerQuestion[]; sourceUrl?: string; sourceType?: string; status?: string };

export default async function MockAnswersPage({ params }: { params: Promise<{ exam: string }> }) {
  const { exam } = await params;
  const slug = decodeURIComponent(exam);
  const entry = (await listPublishedContent("mock_exam_source")).find((candidate) => candidate.slug === slug);
  const body = entry ? parseContentBody<SourceBody>(entry, {}) : {};
  let questions = Array.isArray(body.questions) ? body.questions.filter((question) => question && typeof question.id === "string" && typeof question.prompt === "string" && typeof question.answer === "string") : [];

  // Fallback to compiled data/mock_exam_answers.csv
  let examTitle = entry?.title;
  let sourceLabel = body.sourceType || "後台發布來源";
  let sourceUrl = body.sourceUrl;

  if (!questions.length) {
    const csvMatches = mockAnswersData.filter((r) => r.examId === slug || r.examName === slug);
    if (csvMatches.length) {
      examTitle = csvMatches[0].examName;
      sourceLabel = "CSV 發布標準答案 (data/mock_exam_answers.csv)";
      sourceUrl = "https://github.com/hsuray420/jshs/blob/main/data/mock_exam_answers.csv";
      questions = csvMatches.map((r) => ({
        id: `${r.subject}-${r.questionNumber}`,
        prompt: `${r.subject} 第 ${r.questionNumber} 題`,
        answer: r.answer,
        explanation: r.note || undefined,
      }));
    }
  }

  return (
    <main className="min-h-screen jshs-page-shell jshs-feature-mock-exam">
      <SiteHeader activeHref="/scores/mock" />
      <FeatureHero
        theme="mock-exam"
        eyebrow="模擬考"
        title={examTitle || "模擬考對答案"}
        description="答案由後台 CSV 發布；結果只代表本次作答。"
        illustration="score-history"
      />
      {questions.length ? (
        <MockAnswerWorkspace
          questions={questions}
          sourceUrl={sourceUrl}
          sourceLabel={sourceLabel}
        />
      ) : (
        <MockScoreEmptyState examName={slug} />
      )}
      <SiteFooter />
    </main>
  );
}
