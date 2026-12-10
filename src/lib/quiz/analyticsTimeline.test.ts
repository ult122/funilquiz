import { describe, expect, it } from "vitest";
import { buildParticipantTimeline } from "./analyticsTimeline";

describe("participant analytics timeline", () => {
  const now = new Date("2026-12-09T12:00:00.000Z");

  it("creates hourly buckets for the last 24 hours", () => {
    const timeline = buildParticipantTimeline(
      [
        "2026-12-08T12:15:00.000Z",
        "2026-12-08T13:15:00.000Z",
        "2026-12-07T11:59:00.000Z",
      ],
      "1d",
      now
    );

    expect(timeline).toHaveLength(24);
    expect(timeline[0].count).toBe(1);
    expect(timeline[1].count).toBe(1);
    expect(timeline.reduce((total, point) => total + point.count, 0)).toBe(2);
  });

  it("creates monthly buckets for the full history", () => {
    const timeline = buildParticipantTimeline(
      [
        "2026-10-12T10:00:00.000Z",
        "2026-12-01T10:00:00.000Z",
      ],
      "all",
      now
    );

    expect(timeline).toHaveLength(3);
    expect(timeline.map((point) => point.count)).toEqual([1, 0, 1]);
  });
});
