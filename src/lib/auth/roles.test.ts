import { afterEach, describe, expect, it, vi } from "vitest";
import {
  isConfiguredAdministrator,
  resolveAccountRole,
} from "./roles";

describe("account roles", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("only bootstraps configured administrators with a confirmed email", () => {
    vi.stubEnv("PLATFORM_ADMIN_EMAILS", "owner@example.com, admin@example.com");

    expect(isConfiguredAdministrator(" OWNER@example.com ", "2026-01-01")).toBe(
      true
    );
    expect(isConfiguredAdministrator("owner@example.com", null)).toBe(false);
    expect(isConfiguredAdministrator("other@example.com", "2026-01-01")).toBe(
      false
    );
  });

  it("defaults all other accounts to customer", () => {
    expect(resolveAccountRole(null, "client@example.com", null)).toBe("customer");
    expect(
      resolveAccountRole("administrator", "client@example.com", null)
    ).toBe("administrator");
  });
});
