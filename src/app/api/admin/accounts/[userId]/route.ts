import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdministratorAccess } from "@/lib/auth/account";
import { isConfiguredAdministrator } from "@/lib/auth/roles";
import { createAdminClient } from "@/lib/supabase/admin";

const uuidSchema = z.string().uuid();
const updateAccountSchema = z
  .object({
    role: z.enum(["customer", "administrator"]).optional(),
    accountStatus: z.enum(["active", "suspended"]).optional(),
    plan: z.string().trim().min(1).max(40).optional(),
  })
  .refine((value) => Object.keys(value).length > 0);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const access = await getAdministratorAccess();
  if (access.kind === "denied") {
    return NextResponse.json(
      { error: access.message },
      { status: access.status }
    );
  }

  const { userId } = await context.params;
  if (!uuidSchema.safeParse(userId).success) {
    return NextResponse.json({ error: "Identificador inválido." }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateAccountSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Informe um papel, status ou plano válido." },
      { status: 400 }
    );
  }

  const isChangingAccess =
    parsed.data.role !== undefined || parsed.data.accountStatus !== undefined;
  if (isChangingAccess && userId === access.account.user.id) {
    return NextResponse.json(
      { error: "Não é permitido alterar o próprio papel ou suspender a própria conta." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: targetResult, error: userError } =
    await admin.auth.admin.getUserById(userId);
  if (userError || !targetResult.user) {
    return NextResponse.json({ error: "Conta não encontrada." }, { status: 404 });
  }

  if (
    isChangingAccess &&
    isConfiguredAdministrator(
      targetResult.user.email,
      targetResult.user.email_confirmed_at
    )
  ) {
    return NextResponse.json(
      { error: "A conta administradora inicial não pode ser desativada por aqui." },
      { status: 400 }
    );
  }

  const updates: {
    role?: "customer" | "administrator";
    account_status?: "active" | "suspended";
    plan?: string;
  } = {};
  if (parsed.data.role !== undefined) updates.role = parsed.data.role;
  if (parsed.data.accountStatus !== undefined) {
    updates.account_status = parsed.data.accountStatus;
  }
  if (parsed.data.plan !== undefined) updates.plan = parsed.data.plan;

  const { data: profile, error } = await admin
    .from("profiles")
    .update(updates)
    .eq("id", userId)
    .select("id, plan, role, account_status")
    .maybeSingle();

  if (error) {
    if (error.code === "23514") {
      return NextResponse.json(
        { error: "Não é possível remover o último administrador ativo." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!profile) {
    return NextResponse.json({ error: "Perfil não encontrado." }, { status: 404 });
  }

  return NextResponse.json({
    account: {
      id: profile.id,
      plan: profile.plan,
      role: profile.role,
      accountStatus: profile.account_status,
    },
  });
}
