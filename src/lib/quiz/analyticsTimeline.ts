import type { AnalyticsPeriod } from "./analyticsPeriod";

export interface QuizAnalyticsTimelinePoint {
  start: string;
  count: number;
}

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export function buildParticipantTimeline(
  startedAtValues: string[],
  period: AnalyticsPeriod,
  now: Date = new Date()
): QuizAnalyticsTimelinePoint[] {
  const timestamps = startedAtValues
    .map((value) => Date.parse(value))
    .filter((timestamp) => Number.isFinite(timestamp) && timestamp <= now.getTime());

  if (period === "all") {
    if (timestamps.length === 0) return [];

    const earliest = new Date(
      timestamps.reduce((minimum, timestamp) => Math.min(minimum, timestamp))
    );
    const cursor = new Date(
      Date.UTC(earliest.getUTCFullYear(), earliest.getUTCMonth(), 1)
    );
    const lastMonth = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
    );
    const monthStarts: Date[] = [];

    while (cursor <= lastMonth) {
      monthStarts.push(new Date(cursor));
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }

    const counts = new Array<number>(monthStarts.length).fill(0);
    for (const timestamp of timestamps) {
      const date = new Date(timestamp);
      const monthIndex =
        (date.getUTCFullYear() - earliest.getUTCFullYear()) * 12 +
        date.getUTCMonth() -
        earliest.getUTCMonth();
      if (monthIndex >= 0 && monthIndex < counts.length) {
        counts[monthIndex] += 1;
      }
    }

    return monthStarts.map((start, index) => ({
      start: start.toISOString(),
      count: counts[index],
    }));
  }

  const intervalMs = period === "1d" ? HOUR_MS : DAY_MS;
  const bucketCount = period === "1d" ? 24 : Number.parseInt(period, 10);
  const windowStart = now.getTime() - bucketCount * intervalMs;
  const counts = new Array<number>(bucketCount).fill(0);

  for (const timestamp of timestamps) {
    if (timestamp < windowStart) continue;
    const index = Math.min(
      bucketCount - 1,
      Math.floor((timestamp - windowStart) / intervalMs)
    );
    counts[index] += 1;
  }

  return counts.map((count, index) => ({
    start: new Date(windowStart + index * intervalMs).toISOString(),
    count,
  }));
}
