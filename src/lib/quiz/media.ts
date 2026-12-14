export type QuizImageCarousel = {
  kind: "carousel";
  images: string[];
  mode: "manual" | "automatic";
  intervalSeconds: number;
  direction: "horizontal" | "vertical";
  width?: number | null;
  height?: number | null;
};

export type QuizMediaAsset = {
  kind: "asset";
  url: string;
  direction: "horizontal" | "vertical";
  width?: number | null;
  height?: number | null;
};

const CAROUSEL_PREFIX = "quiz-carousel:";
const ASSET_PREFIX = "quiz-asset:";

export function parseQuizMedia(value: string): QuizImageCarousel | null {
  if (!value.startsWith(CAROUSEL_PREFIX)) return null;
  try {
    const parsed = JSON.parse(value.slice(CAROUSEL_PREFIX.length)) as Partial<QuizImageCarousel>;
    if (parsed.kind !== "carousel" || !Array.isArray(parsed.images) || parsed.images.length < 1 || parsed.images.length > 10) return null;
    if (!parsed.images.every((image) => typeof image === "string")) return null;
    return {
      kind: "carousel",
      images: parsed.images,
      mode: parsed.mode === "automatic" ? "automatic" : "manual",
      intervalSeconds: Math.min(120, Math.max(1, Number(parsed.intervalSeconds) || 5)),
      direction: parsed.direction === "vertical" ? "vertical" : "horizontal",
      width: normalizeDimension(parsed.width),
      height: normalizeDimension(parsed.height),
    };
  } catch {
    return null;
  }
}

export function serializeQuizMedia(carousel: QuizImageCarousel) {
  return `${CAROUSEL_PREFIX}${JSON.stringify(carousel)}`;
}

export function parseQuizMediaAsset(value: string): QuizMediaAsset | null {
  if (!value.startsWith(ASSET_PREFIX)) return null;
  try {
    const parsed = JSON.parse(value.slice(ASSET_PREFIX.length)) as Partial<QuizMediaAsset>;
    if (parsed.kind !== "asset" || typeof parsed.url !== "string" || !parsed.url) return null;
    return {
      kind: "asset",
      url: parsed.url,
      direction: parsed.direction === "vertical" ? "vertical" : "horizontal",
      width: normalizeDimension(parsed.width),
      height: normalizeDimension(parsed.height),
    };
  } catch {
    return null;
  }
}

export function serializeQuizMediaAsset(url: string, direction: "horizontal" | "vertical", width: number | null = null, height: number | null = null) {
  return direction === "horizontal" && width === null && height === null
    ? url
    : `${ASSET_PREFIX}${JSON.stringify({ kind: "asset", url, direction, width, height })}`;
}

function normalizeDimension(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  return Math.min(1600, Math.max(40, Math.round(value)));
}
