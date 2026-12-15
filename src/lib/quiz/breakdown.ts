import type { QuizBreakdownScreen, QuizQuestion } from "./types";

export function getBreakdownContentOrder(screen: QuizBreakdownScreen): string[] {
  const available = new Set([
    "image",
    "description",
    ...(screen.extraTexts ?? []).map((item) => `text:${item.id}`),
    ...(screen.extraImages ?? []).map((item) => `extra-image:${item.id}`),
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
  const extraImages = (question.appearance_config.extraImages ?? []).map(
    (item) => `extra-image:${item.id}`
  );
  const mediaPosition = question.appearance_config.mediaPosition ?? "above";
  const fallback = mediaPosition === "above"
    ? ["image", "title", "description", ...extras, ...extraImages, "answers"]
    : mediaPosition === "between"
      ? ["title", "description", "image", ...extras, ...extraImages, "answers"]
      : ["title", "description", ...extras, ...extraImages, "answers", "image"];
  const available = new Set(["title", "description", "image", "answers", ...extras, ...extraImages]);
  const order = question.appearance_config.contentOrder?.filter((key) => available.has(key)) ?? fallback;
  const ordered = [...order];

  for (const key of available) {
    if (!ordered.includes(key)) ordered.push(key);
  }
  return ordered;
}
