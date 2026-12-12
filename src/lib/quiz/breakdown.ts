import type { QuizBreakdownScreen } from "./types";

export function getBreakdownContentOrder(screen: QuizBreakdownScreen): string[] {
  const available = new Set([
    "image",
    "description",
    ...(screen.extraTexts ?? []).map((item) => `text:${item.id}`),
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
