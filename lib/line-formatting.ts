/**
 * Remove Markdown syntax for plain-text environments (e.g. LINE Chat).
 */
export function stripMarkdown(markdown: string): string {
  let text = markdown;

  // 1. Remove fenced code blocks
  text = text.replace(/```[\s\S]*?```/g, (match) => {
    return match.replace(/^```[^\n]*\n?/m, "").replace(/\n?```$/m, "");
  });

  // 2. Inline code
  text = text.replace(/`([^`\n]+)`/g, "$1");

  // 3. Headers (# H1, ## H2, etc.)
  text = text.replace(/^#{1,6}\s+/gm, "");

  // 4. Bullet list markers (*, -, +) -> • (convert before italic parsing so list asterisks aren't eaten)
  text = text.replace(/^[*+-]\s+/gm, "• ");

  // 5. Bold & Italic formatting (avoid crossing newlines or matching trailing spaces)
  text = text.replace(/\*\*\*(?!\s)([^*\n]+?)(?<!\s)\*\*\*/g, "$1");
  text = text.replace(/\*\*(?!\s)([^*\n]+?)(?<!\s)\*\*/g, "$1");
  text = text.replace(/\*(?!\s)([^*\n]+?)(?<!\s)\*/g, "$1");
  text = text.replace(/___(?!\s)([^_\n]+?)(?<!\s)___/g, "$1");
  text = text.replace(/__(?!\s)([^_\n]+?)(?<!\s)__/g, "$1");
  text = text.replace(/_(?!\s)([^_\n]+?)(?<!\s)_/g, "$1");

  // 6. Strikethrough
  text = text.replace(/~~(?!\s)([^~\n]+?)(?<!\s)~~/g, "$1");

  // 7. Blockquotes
  text = text.replace(/^>\s+/gm, "");

  // 8. Markdown links: [Title](URL) -> Title (URL)
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)");

  // 9. Collapse excessive newlines
  text = text.replace(/\n{3,}/g, "\n\n");

  return text.trim();
}

/**
 * Format an AI answer for LINE Chat:
 * - Strips Markdown
 * - Appends the most relevant source link (if present)
 * - Limits single message to <= 1000 characters
 */
export function formatLineReply(
  answer: string,
  sources: readonly { title: string; url: string }[] = []
): string {
  let plain = stripMarkdown(answer);
  const humanPrompt = "\n\n───────────────\n👤 如需專人協助，請回傳「真人客服」或點選下方按鈕";

  let sourceSuffix = "";
  if (sources.length > 0) {
    const top = sources[0];
    sourceSuffix = `\n\n📌 參考連結：\n• ${top.title}\n  ${top.url}`;
  }

  const footer = `${sourceSuffix}${humanPrompt}`;
  const maxPlainLen = 1000 - footer.length;

  if (plain.length > maxPlainLen) {
    plain = plain.slice(0, Math.max(0, maxPlainLen - 12)) + "...\n(內容已截斷)";
  }

  return `${plain}${footer}`;
}
