import {
  searchSiteKnowledge,
  formatAssistantContext,
  type AssistantSource,
} from "./assistant-knowledge.ts";
import {
  buildAssistantInstruction,
  buildAssistantSearchQuery,
  getAssistantAction,
  getAssistantConversationReply,
  routeAssistantIntent,
  sanitizeAssistantQuestion,
  type AssistantAction,
  type AssistantHistoryItem,
} from "./assistant-policy.ts";

export const DEFAULT_WORKERS_AI_MODEL = "@cf/meta/llama-3.1-8b-instruct-fast";
export const OFFICIAL_SOURCE_FALLBACK_TEXT =
  "目前本站沒有足夠的官方資料可以確認這項規定。請前往官方簡章與規則頁，依你的就學區與學年度查看原始來源。";

export type Source = Readonly<{ title: string; url: string; snippet?: string }>;

export type AssistantFastReplyResult =
  | {
      type: "action";
      answer: string;
      action: AssistantAction;
      sources: readonly AssistantSource[];
    }
  | {
      type: "conversation";
      answer: string;
      sources: readonly AssistantSource[];
    };

/**
 * Safely acquire the Workers AI binding in either workerd runtime or local environment.
 */
export async function getWorkersAiBinding(): Promise<{
  run(model: string, input: Record<string, unknown>): Promise<unknown>;
} | null> {
  const globalEnv = (
    globalThis as unknown as {
      env?: { AI?: { run(model: string, input: Record<string, unknown>): Promise<unknown> } };
    }
  )?.env;
  if (globalEnv?.AI && typeof globalEnv.AI.run === "function") {
    return globalEnv.AI;
  }
  try {
    const cf = await import("cloudflare:workers");
    const cfEnv = cf?.env as unknown as { AI?: { run(model: string, input: Record<string, unknown>): Promise<unknown> } };
    if (cfEnv?.AI && typeof cfEnv.AI.run === "function") {
      return cfEnv.AI;
    }
  } catch {}
  return null;
}

/**
 * Retrieve configured model name or fallback to default llama-3.1-8b.
 */
export function getWorkersAiModel(): string {
  if (typeof process !== "undefined" && process.env?.WORKERS_AI_MODEL) {
    return process.env.WORKERS_AI_MODEL;
  }
  const globalEnv = (
    globalThis as unknown as { env?: { WORKERS_AI_MODEL?: string } }
  )?.env;
  if (globalEnv?.WORKERS_AI_MODEL) {
    return globalEnv.WORKERS_AI_MODEL;
  }
  return DEFAULT_WORKERS_AI_MODEL;
}

/**
 * Check if the question is an immediate greeting or tool action redirect.
 * Returns in 0ms without hitting Workers AI or database.
 */
export function getAssistantFastReply(question: string): AssistantFastReplyResult | null {
  const sanitized = sanitizeAssistantQuestion(question);
  const action = getAssistantAction(sanitized);
  if (action) {
    return {
      type: "action",
      answer: action.reason,
      action,
      sources: [],
    };
  }

  const conversationReply = getAssistantConversationReply(sanitized);
  if (conversationReply) {
    return {
      type: "conversation",
      answer: conversationReply,
      sources: [],
    };
  }

  return null;
}

/**
 * Execute Workers AI call using Cloudflare Workers binding env.AI.
 */
export async function callWorkersAi({
  messages,
  temperature = 0.25,
  max_tokens = 2048,
  stream = false,
  model,
}: {
  messages: Array<{ role: string; content: string }>;
  temperature?: number;
  max_tokens?: number;
  stream?: boolean;
  model?: string;
}): Promise<unknown> {
  const ai = await getWorkersAiBinding();
  if (!ai) {
    throw new Error("assistant_not_configured");
  }

  const resolvedModel = model || getWorkersAiModel();
  return await ai.run(resolvedModel, {
    messages,
    temperature,
    max_tokens,
    ...(stream ? { stream: true } : {}),
  });
}

/**
 * Extract plain text string from Workers AI response payload.
 */
export function extractWorkersAnswer(payload: unknown): string {
  if (typeof payload === "string") return payload.trim();
  if (!payload || typeof payload !== "object") return "";
  const record = payload as {
    response?: unknown;
    result?: unknown;
    choices?: Array<{ message?: { content?: unknown } }>;
  };
  if (typeof record.response === "string") return record.response.trim();
  if (typeof record.result === "string") return record.result.trim();
  if (
    record.result &&
    typeof record.result === "object" &&
    typeof (record.result as { response?: unknown }).response === "string"
  ) {
    return (record.result as { response: string }).response.trim();
  }
  const content = record.choices?.[0]?.message?.content;
  return typeof content === "string" ? content.trim() : "";
}

/**
 * High-level Q&A runner used by LINE Webhook and non-streaming callers.
 * Encapsulates fast replies, knowledge retrieval, system prompt, and Workers AI.
 */
export async function askAssistant({
  question,
  history = [],
}: {
  question: string;
  history?: readonly AssistantHistoryItem[];
}): Promise<
  | {
      ok: true;
      type: "fast_reply" | "official_source_required" | "ai";
      answer: string;
      sources: readonly AssistantSource[];
      action?: AssistantAction;
    }
  | {
      ok: false;
      error: string;
    }
> {
  const sanitized = sanitizeAssistantQuestion(question);
  if (sanitized.length < 2) {
    return { ok: false, error: "question_too_short" };
  }

  // 1. Fast replies
  const fast = getAssistantFastReply(sanitized);
  if (fast) {
    return {
      ok: true,
      type: "fast_reply",
      answer: fast.answer,
      sources: fast.sources,
      action: fast.type === "action" ? fast.action : undefined,
    };
  }

  // 2. Intent & knowledge search
  const intent = routeAssistantIntent(sanitized, history);
  let sources: readonly AssistantSource[] = [];
  let retrievalError = false;

  if (intent !== "GENERAL") {
    try {
      sources = searchSiteKnowledge(buildAssistantSearchQuery(sanitized, history));
    } catch (error) {
      retrievalError = true;
      console.error(
        "Assistant site retrieval failed",
        error instanceof Error ? error.message : "unknown_error"
      );
    }
  }

  if (intent === "OFFICIAL_SOURCE_REQUIRED" && !sources.length) {
    return {
      ok: true,
      type: "official_source_required",
      answer: OFFICIAL_SOURCE_FALLBACK_TEXT,
      sources: [],
    };
  }

  // 3. Assemble prompt and call Workers AI
  const prompt = `ROUTING_INTENT: ${intent}\nSITE_RETRIEVAL_STATUS: ${
    retrievalError ? "failed" : intent === "GENERAL" ? "not_needed" : sources.length ? "found" : "empty"
  }\nSITE_CONTEXT:\n${formatAssistantContext(sources) || "（沒有提供本站檢索資料）"}\n\nUSER QUESTION:\n${sanitized}`;

  try {
    const payload = await callWorkersAi({
      messages: [
        { role: "system", content: buildAssistantInstruction() },
        ...history.map((item) => ({ role: item.role, content: item.content })),
        { role: "user", content: prompt },
      ],
      temperature: intent === "GENERAL" ? 0.25 : 0.15,
      max_tokens: 2048,
      stream: false,
    });

    const answer = extractWorkersAnswer(payload);
    if (!answer) {
      return { ok: false, error: "assistant_empty_response" };
    }

    return {
      ok: true,
      type: "ai",
      answer,
      sources: intent === "GENERAL" ? [] : sources,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "assistant_provider_failed",
    };
  }
}

export { stripMarkdown, formatLineReply } from "./line-formatting.ts";
