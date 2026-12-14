import "server-only";
import { isConfiguredAdministrator } from "@/lib/auth/roles";
import { createAdminClient } from "@/lib/supabase/admin";

export async function getPlatformAccountsPage(page: number, pageSize = 50) {
  const admin = createAdminClient();
  const { data: userPage, error: usersError } =
    await admin.auth.admin.listUsers({ page, perPage: pageSize });
  if (usersError) {
    return { ok: false as const, error: usersError.message };
  }

  const ids = userPage.users.map((user) => user.id);
  const { data: profiles, error: profilesError } =
    ids.length > 0
      ? await admin
          .from("profiles")
          .select("id, full_name, plan, admin_plan_override, billing_status, role, account_status, created_at")
          .in("id", ids)
      : { data: [], error: null };
  if (profilesError) {
    return { ok: false as const, error: profilesError.message };
  }

  const profilesById = new Map(
    (profiles ?? []).map((profile) => [profile.id, profile])
  );
  const accounts = userPage.users.map((user) => {
    const profile = profilesById.get(user.id);
    const fullName =
      profile?.full_name ??
      (typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : null);
    const bootstrapAdmin = isConfiguredAdministrator(
      user.email,
      user.email_confirmed_at
    );

    return {
      id: user.id,
      email: user.email ?? "",
      fullName,
      plan: profile?.admin_plan_override ?? (profile?.billing_status === "authorized" ? profile.plan : "free"),
      planOverride: profile?.admin_plan_override ?? null,
      role: bootstrapAdmin ? "administrator" : profile?.role ?? "customer",
      accountStatus: profile?.account_status ?? "active",
      createdAt: profile?.created_at ?? user.created_at,
      bootstrapAdmin,
    };
  });

  return {
    ok: true as const,
    accounts,
    hasMore: userPage.users.length === pageSize,
  };
}
