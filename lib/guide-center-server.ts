import { listPublishedContent, parseContentBody } from "@/db/content-store";
import csvCompiledArticles from "../content/schools/generated/guide-articles.json" with { type: "json" };

export type GuideArticleRecord = (typeof csvCompiledArticles)[number];

/** Published D1 articles override the CSV catalog by slug; CSV content keeps the public hub always synchronized. */
export async function getPublishedGuideArticles(): Promise<readonly GuideArticleRecord[]> {
  try {
    const entries = await listPublishedContent("knowledge_article");
    const managed = entries.flatMap((entry) => {
      const body = parseContentBody(entry, {} as Record<string, unknown>);
      if (!isGuideBody(body)) return [];
      return [{ id: entry.id, slug: entry.slug, title: entry.title, summary: entry.summary, ...body } as GuideArticleRecord];
    });
    return managed.length ? managed : csvCompiledArticles;
  } catch {
    return csvCompiledArticles;
  }
}

function isGuideBody(value: Record<string, unknown>): value is Omit<GuideArticleRecord, "id" | "slug" | "title" | "summary"> {
  return typeof value.category === "string" && typeof value.body === "string" && Array.isArray(value.sources);
}
