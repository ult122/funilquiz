import type { EndingScreenConfig, WelcomeScreenConfig } from "./types";

export function getWelcomeContentOrder(screen: WelcomeScreenConfig) {
  const hidePrimaryMedia = screen.hidePrimaryMedia ?? !screen.imageUrl;
  return getOrder(screen.contentOrder, screen.columnBlocks, ["image", "title", "description"], screen.extraTexts, screen.extraImages, hidePrimaryMedia);
}

export function getEndingContentOrder(screen: EndingScreenConfig) {
  const hidePrimaryMedia = screen.hidePrimaryMedia ?? !screen.imageUrl;
  return getOrder(screen.contentOrder, screen.columnBlocks, ["image", "title", "description"], screen.extraTexts, screen.extraImages, hidePrimaryMedia);
}

function getOrder(current: string[] | undefined, blocks: { id: string }[] | undefined, fallback: string[], texts: { id: string }[] = [], images: { id: string }[] = [], hidePrimaryMedia = false) {
  const baseItems = hidePrimaryMedia ? fallback.filter((key) => key !== "image") : fallback;
  const available = new Set([
    ...baseItems,
    ...(blocks ?? []).map((block) => `columns:${block.id}`),
    ...texts.map((item) => `text:${item.id}`),
    ...images.map((item) => `extra-image:${item.id}`),
  ]);
  const order = (current ?? baseItems).filter((key) => available.has(key));
  for (const key of available) if (!order.includes(key)) order.push(key);
  return order;
}

