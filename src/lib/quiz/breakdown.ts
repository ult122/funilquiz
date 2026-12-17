import type { QuizBreakdownScreen, QuizQuestion } from "./types";

export function getBreakdownContentOrder(screen: QuizBreakdownScreen): string[] {
  const available = new Set([
    ...(!screen.hidePrimaryMedia && (screen.imageUrl || screen.hidePrimaryMedia === false) ? ["image"] : []),
    "title",
    "description",
    ...(screen.extraTexts ?? []).map((item) => `text:${item.id}`),
    ...(screen.extraImages ?? []).map((item) => `extra-image:${item.id}`),
    ...(screen.columnBlocks ?? []).map((item) => `columns:${item.id}`),
  ]);
  const fallback = screen.imagePosition === "below"
    ? ["title", "description", "image"]
    : ["image", "title", "description"];
  const order = (screen.contentOrder ?? fallback).filter((key) => available.has(key));
  const ordered = [...order];

  // Older saved orders did not include the title. Keep it beside the main
  // content while allowing newer orders to place it anywhere in the card.
  if (!ordered.includes("title")) {
    const descriptionIndex = ordered.indexOf("description");
    ordered.splice(descriptionIndex < 0 ? ordered.length : descriptionIndex, 0, "title");
  }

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
  const showPrimaryMedia = Boolean(question.media_url) && question.appearance_config.hidePrimaryMedia !== true;
  const available = new Set(["title", "description", ...(showPrimaryMedia ? ["image"] : []), "answers", ...extras, ...extraImages]);
  const order = (question.appearance_config.contentOrder ?? fallback).filter((key) => available.has(key));
  const ordered = [...order];

  for (const key of available) {
    if (!ordered.includes(key)) ordered.push(key);
  }
  return ordered;
}
