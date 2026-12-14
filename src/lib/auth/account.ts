import "server-only";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { resolveAccountRole, type AccountStatus } from "./roles";

export type CurrentAccountResult =
  | { kind: "unauthenticated" }
  | { kind: "unavailable"; message: string }
  | {
      kind: "ready";
      user: User;
      role: "customer" | "administrator";
      accountStatus: AccountStatus;
      billingStatus: string;
      plan: string;
      planOverride: string | null;
      fullName: string | null;
    };

export type AdministratorAccessResult =
  | {
      kind: "allowed";
      account: Extract<CurrentAccountResult, { kind: "ready" }>;
    }
  | { kind: "denied"; status: 401 | 403 | 503; message: string };

export async function getCurrentAccount(): Promise<CurrentAccountResult> {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) return { kind: "unauthenticated" };
  const user = authData.user;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role, account_status, plan, admin_plan_override, billing_status, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    return {
      kind: "unavailable",
      message:
        "Não foi possível carregar o perfil da conta. Aplique as migrations pendentes em supabase/migrations e tente novamente.",
    };
  }
  if (!profile) {
    return {
      kind: "unavailable",
      message:
        "O perfil desta conta não foi criado. Verifique as migrations do Supabase e tente novamente.",
    };
  }

  const isBootstrapAdmin =
    resolveAccountRole("customer", user.email, user.email_confirmed_at) ===
    "administrator";
  if (isBootstrapAdmin && profile.role !== "administrator") {
    const admin = createAdminClient();
    const { error: promotionError } = await admin
      .from("profiles")
      .update({ role: "administrator" })
      .eq("id", user.id);
    if (promotionError) {
      return {
        kind: "unavailable",
        message:
          "Não foi possível habilitar a conta administradora. Aplique a migration 006_account_roles.sql no Supabase e tente novamente.",
      };
    }
    profile.role = "administrator";
  }

  return {
    kind: "ready",
    user,
    role: resolveAccountRole(
      profile.role,
      user.email,
      user.email_confirmed_at
    ),
    accountStatus: profile.account_status,
    billingStatus: profile.billing_status,
    plan: profile.admin_plan_override ?? (profile.billing_status === "authorized" ? profile.plan : "free"),
    planOverride: profile.admin_plan_override,
    fullName:
      profile.full_name ??
      (typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : null),
  };
}

export async function getAdministratorAccess(): Promise<AdministratorAccessResult> {
  const account = await getCurrentAccount();
  if (account.kind === "unauthenticated") {
    return {
      kind: "denied",
      status: 401,
      message: "Não autenticado.",
    };
  }
  if (account.kind === "unavailable") {
    return { kind: "denied", status: 503, message: account.message };
  }
  if (account.accountStatus === "suspended") {
    return {
      kind: "denied",
      status: 403,
      message: "Esta conta está suspensa.",
    };
  }
  if (account.role !== "administrator") {
    return {
      kind: "denied",
      status: 403,
      message: "Acesso restrito ao administrador da plataforma.",
    };
  }
  return { kind: "allowed", account };
}
