import type { QuizBreakdownScreen, QuizQuestion } from "./types";

export function getBreakdownContentOrder(screen: QuizBreakdownScreen): string[] {
  const available = new Set([
    "image",
    "description",
    ...(screen.extraTexts ?? []).map((item) => `text:${item.id}`),
    ...(screen.columnBlocks ?? []).map((item) => `columns:${item.id}`),
  ]);
  const fallback = screen.imagePosition === "below"
    ? ["description", "image"]
    : ["image", "description"];
  const order = screen.contentOrder?.filter((key) => available.has(key)) ?? fallback;
  const ordered = [...order];

  for (const key of available) {
    if (!ordered.includes(key)) ordered.push(key);
  }
  return ordered;
}

export function getQuestionContentOrder(question: QuizQuestion): string[] {
  const extras = (question.appearance_config.extraTexts ?? []).map(
    (item) => `text:${item.id}`
  );
  const mediaPosition = question.appearance_config.mediaPosition ?? "above";
  const fallback = mediaPosition === "above"
    ? ["image", "title", "description", ...extras, "answers"]
    : mediaPosition === "between"
      ? ["title", "description", "image", ...extras, "answers"]
      : ["title", "description", ...extras, "answers", "image"];
  const available = new Set(["title", "description", "image", "answers", ...extras]);
  const order = question.appearance_config.contentOrder?.filter((key) => available.has(key)) ?? fallback;
  const ordered = [...order];

  for (const key of available) {
    if (!ordered.includes(key)) ordered.push(key);
  }
  return ordered;
}
