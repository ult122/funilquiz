export type QuizImageCarousel = {
  kind: "carousel";
  images: string[];
  mode: "manual" | "automatic";
  intervalSeconds: number;
};

const PREFIX = "quiz-carousel:";

export function parseQuizMedia(value: string): QuizImageCarousel | null {
  if (!value.startsWith(PREFIX)) return null;
  try {
    const parsed = JSON.parse(value.slice(PREFIX.length)) as Partial<QuizImageCarousel>;
    if (parsed.kind !== "carousel" || !Array.isArray(parsed.images) || parsed.images.length < 1 || parsed.images.length > 10) return null;
    if (!parsed.images.every((image) => typeof image === "string")) return null;
    return {
      kind: "carousel",
      images: parsed.images,
      mode: parsed.mode === "automatic" ? "automatic" : "manual",
      intervalSeconds: Math.min(120, Math.max(1, Number(parsed.intervalSeconds) || 5)),
    };
  } catch {
    return null;
  }
}

export function serializeQuizMedia(carousel: QuizImageCarousel) {
  return `${PREFIX}${JSON.stringify(carousel)}`;
}
