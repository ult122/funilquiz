import { describe, expect, it } from "vitest";
import { getAnalyticsSince, parseAnalyticsPeriod } from "./analyticsPeriod";

describe("analytics periods", () => {
  it("supports total and the requested rolling day ranges", () => {
    const now = new Date("2026-12-09T12:00:00.000Z");

    expect(parseAnalyticsPeriod("all")).toBe("all");
    expect(parseAnalyticsPeriod("30d")).toBe("30d");
    expect(parseAnalyticsPeriod("14d")).toBe("14d");
    expect(parseAnalyticsPeriod("7d")).toBe("7d");
    expect(parseAnalyticsPeriod("1d")).toBe("1d");
    expect(parseAnalyticsPeriod("90d")).toBeNull();
    expect(getAnalyticsSince("1d", now)).toBe("2026-12-08T12:00:00.000Z");
    expect(getAnalyticsSince("all", now)).toBeNull();
  });
});
