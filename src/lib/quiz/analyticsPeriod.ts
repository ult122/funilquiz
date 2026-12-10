export const ANALYTICS_PERIODS = [
  "all",
  "30d",
  "14d",
  "7d",
  "1d",
] as const;

export type AnalyticsPeriod = (typeof ANALYTICS_PERIODS)[number];

export function parseAnalyticsPeriod(value: string | null): AnalyticsPeriod | null {
  if (value === null || value === "all") return "all";
  return ANALYTICS_PERIODS.includes(value as AnalyticsPeriod)
    ? (value as AnalyticsPeriod)
    : null;
}

export function getAnalyticsSince(
  period: AnalyticsPeriod,
  now: Date = new Date()
): string | null {
  if (period === "all") return null;
  const days = Number.parseInt(period, 10);
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
}
