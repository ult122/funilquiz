import { beforeEach, describe, expect, it, vi } from "vitest";

const { createAdminClient, getAdministratorAccess, isConfiguredAdministrator } =
  vi.hoisted(() => ({
    createAdminClient: vi.fn(),
    getAdministratorAccess: vi.fn(),
    isConfiguredAdministrator: vi.fn(),
  }));

vi.mock("@/lib/auth/account", () => ({ getAdministratorAccess }));
vi.mock("@/lib/auth/roles", () => ({ isConfiguredAdministrator }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient }));

import { DELETE } from "./route";

const ADMIN_ID = "7a974b4f-f4f7-4f14-ab5b-dc3bb87a69f4";
const CUSTOMER_ID = "c50a16ca-7412-4c12-a30d-f954f5857204";
const QUIZ_ID = "eb47bd33-c20e-4e8d-a54b-9f2445bb15e2";

function createRequest() {
  return new Request(`http://localhost/api/admin/accounts/${CUSTOMER_ID}`, {
    method: "DELETE",
  });
}

function createAdminMock({
  role = "customer",
  storageListError = null,
}: {
  role?: string;
  storageListError?: { message: string } | null;
} = {}) {
  const profileQuery = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({
      data: { role },
      error: null,
    }),
  };
  const bucket = {
    list: vi.fn(async (prefix: string) => {
      if (storageListError) {
        return { data: null, error: storageListError };
      }
      return prefix === CUSTOMER_ID
        ? { data: [{ id: null, name: QUIZ_ID }], error: null }
        : { data: [{ id: "image-id", name: "cover.png" }], error: null };
    }),
    remove: vi.fn().mockResolvedValue({ data: [], error: null }),
  };
  const authAdmin = {
    getUserById: vi.fn().mockResolvedValue({
      data: {
        user: {
          id: CUSTOMER_ID,
          email: "cliente@example.com",
          email_confirmed_at: "2026-01-01T00:00:00.000Z",
        },
      },
      error: null,
    }),
    deleteUser: vi.fn().mockResolvedValue({ data: { user: null }, error: null }),
  };

  createAdminClient.mockReturnValue({
    auth: { admin: authAdmin },
    from: vi.fn(() => profileQuery),
    storage: { from: vi.fn(() => bucket) },
  });

  return { authAdmin, bucket };
}

describe("DELETE /api/admin/accounts/[userId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getAdministratorAccess.mockResolvedValue({
      kind: "allowed",
      account: { user: { id: ADMIN_ID } },
    });
    isConfiguredAdministrator.mockReturnValue(false);
  });

  it("deletes a customer and removes their uploaded assets", async () => {
    const { authAdmin, bucket } = createAdminMock();

    const response = await DELETE(createRequest(), {
      params: Promise.resolve({ userId: CUSTOMER_ID }),
    });

    expect(response.status).toBe(200);
    expect(bucket.remove).toHaveBeenCalledWith([
      `${CUSTOMER_ID}/${QUIZ_ID}/cover.png`,
    ]);
    expect(authAdmin.deleteUser).toHaveBeenCalledWith(CUSTOMER_ID, false);
  });

  it("does not allow deleting another administrator", async () => {
    const { authAdmin, bucket } = createAdminMock({ role: "administrator" });

    const response = await DELETE(createRequest(), {
      params: Promise.resolve({ userId: CUSTOMER_ID }),
    });

    expect(response.status).toBe(400);
    expect(bucket.list).not.toHaveBeenCalled();
    expect(authAdmin.deleteUser).not.toHaveBeenCalled();
  });

  it("does not delete the configured bootstrap administrator", async () => {
    const { authAdmin, bucket } = createAdminMock();
    isConfiguredAdministrator.mockReturnValue(true);

    const response = await DELETE(createRequest(), {
      params: Promise.resolve({ userId: CUSTOMER_ID }),
    });

    expect(response.status).toBe(400);
    expect(bucket.list).not.toHaveBeenCalled();
    expect(authAdmin.deleteUser).not.toHaveBeenCalled();
  });

  it("keeps the account if uploaded assets cannot be listed", async () => {
    const { authAdmin } = createAdminMock({
      storageListError: { message: "Storage indisponível" },
    });

    const response = await DELETE(createRequest(), {
      params: Promise.resolve({ userId: CUSTOMER_ID }),
    });
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toContain("Storage indisponível");
    expect(authAdmin.deleteUser).not.toHaveBeenCalled();
  });
});
