import { describe, expect, it, vi } from "vitest";

const { createAdminClient } = vi.hoisted(() => ({
  createAdminClient: vi.fn(),
}));

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient }));

import { PATCH } from "./route";

describe("PATCH /api/public/sessions/[token]", () => {
  it("completes sessions without a report when the report migration is missing", async () => {
    const updates: Array<Record<string, unknown>> = [];
    const updateResults = [
      {
        error: {
          code: "42703",
          message: "column quiz_sessions.report_snapshot does not exist",
        },
      },
      { error: null },
    ];
    const sessionQuery = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: "session-id", status: "in_progress", version_id: null },
        error: null,
      }),
    };
    const admin = {
      from: vi.fn(() => ({
        ...sessionQuery,
        update: vi.fn((values: Record<string, unknown>) => {
          updates.push(values);
          return {
            eq: vi.fn().mockImplementation(async () => updateResults.shift()),
          };
        }),
      })),
    };
    createAdminClient.mockReturnValue(admin);

    const response = await PATCH(
      new Request("http://localhost/api/public/sessions/token", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "complete" }),
      }),
      { params: Promise.resolve({ token: "7a974b4f-f4f7-4f14-ab5b-dc3bb87a69f4" }) }
    );

    expect(response.status).toBe(200);
    expect(updates).toHaveLength(2);
    expect(updates[0]).toHaveProperty("report_snapshot", null);
    expect(updates[1]).not.toHaveProperty("report_snapshot");
  });
});
