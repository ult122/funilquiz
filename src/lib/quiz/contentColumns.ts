import type { EndingScreenConfig, WelcomeScreenConfig } from "./types";

export function getWelcomeContentOrder(screen: WelcomeScreenConfig) {
  return getOrder(screen.contentOrder, screen.columnBlocks, ["image", "title", "description"]);
}

export function getEndingContentOrder(screen: EndingScreenConfig) {
  return getOrder(screen.contentOrder, screen.columnBlocks, ["image", "title", "description"]);
}

function getOrder(current: string[] | undefined, blocks: { id: string }[] | undefined, fallback: string[]) {
  const available = new Set([...fallback, ...(blocks ?? []).map((block) => `columns:${block.id}`)]);
  const order = (current ?? fallback).filter((key) => available.has(key));
  for (const key of available) if (!order.includes(key)) order.push(key);
  return order;
}

