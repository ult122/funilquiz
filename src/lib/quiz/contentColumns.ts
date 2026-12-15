import type { EndingScreenConfig, WelcomeScreenConfig } from "./types";

export function getWelcomeContentOrder(screen: WelcomeScreenConfig) {
  return getOrder(screen.contentOrder, screen.columnBlocks, ["image", "title", "description"], screen.extraTexts, screen.extraImages);
}

export function getEndingContentOrder(screen: EndingScreenConfig) {
  return getOrder(screen.contentOrder, screen.columnBlocks, ["image", "title", "description"], screen.extraTexts, screen.extraImages);
}

function getOrder(current: string[] | undefined, blocks: { id: string }[] | undefined, fallback: string[], texts: { id: string }[] = [], images: { id: string }[] = []) {
  const available = new Set([
    ...fallback,
    ...(blocks ?? []).map((block) => `columns:${block.id}`),
    ...texts.map((item) => `text:${item.id}`),
    ...images.map((item) => `extra-image:${item.id}`),
  ]);
  const order = (current ?? fallback).filter((key) => available.has(key));
  for (const key of available) if (!order.includes(key)) order.push(key);
  return order;
}

