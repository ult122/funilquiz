import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdministratorAccess } from "@/lib/auth/account";
import { isConfiguredAdministrator } from "@/lib/auth/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  isVercelDomainsConfigured,
  requestVercelDomain,
} from "@/lib/domains/vercel";

const uuidSchema = z.string().uuid();
const updateAccountSchema = z
  .object({
    role: z.enum(["customer", "administrator"]).optional(),
    accountStatus: z.enum(["active", "suspended"]).optional(),
    planOverride: z.enum(["free", "pro", "business"]).nullable().optional(),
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
    admin_plan_override?: "free" | "pro" | "business" | null;
  } = {};
  if (parsed.data.role !== undefined) updates.role = parsed.data.role;
  if (parsed.data.accountStatus !== undefined) {
    updates.account_status = parsed.data.accountStatus;
  }
  if (parsed.data.planOverride !== undefined) {
    updates.admin_plan_override = parsed.data.planOverride;
  }

  const { data: profile, error } = await admin
    .from("profiles")
    .update(updates)
    .eq("id", userId)
    .select("id, plan, billing_status, admin_plan_override, role, account_status")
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
      plan: profile.admin_plan_override ?? (profile.billing_status === "authorized" ? profile.plan : "free"),
      planOverride: profile.admin_plan_override,
      role: profile.role,
      accountStatus: profile.account_status,
    },
  });
}

export async function DELETE(
  _request: Request,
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
  if (userId === access.account.user.id) {
    return NextResponse.json(
      { error: "Não é permitido excluir a própria conta." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: targetResult, error: userError } =
    await admin.auth.admin.getUserById(userId);
  if (userError) {
    const status = userError.status === 404 ? 404 : 500;
    return NextResponse.json(
      { error: status === 404 ? "Conta não encontrada." : userError.message },
      { status }
    );
  }
  if (!targetResult.user) {
    return NextResponse.json({ error: "Conta não encontrada." }, { status: 404 });
  }

  if (
    isConfiguredAdministrator(
      targetResult.user.email,
      targetResult.user.email_confirmed_at
    )
  ) {
    return NextResponse.json(
      { error: "A conta administradora inicial não pode ser excluída por aqui." },
      { status: 400 }
    );
  }

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  if (profileError) {
    return NextResponse.json({ error: profileError.message }, { status: 500 });
  }
  if (profile?.role === "administrator") {
    return NextResponse.json(
      { error: "Somente contas de clientes podem ser excluídas por aqui." },
      { status: 400 }
    );
  }

  const bucket = admin.storage.from("quiz-assets");
  const filePaths: string[] = [];
  const pageSize = 1000;

  const collectFiles = async (prefix: string): Promise<void> => {
    let offset = 0;
    while (true) {
      const { data: entries, error } = await bucket.list(prefix, {
        limit: pageSize,
        offset,
        sortBy: { column: "name", order: "asc" },
      });
      if (error) throw new Error(error.message);

      const items = entries ?? [];
      for (const entry of items) {
        const path = `${prefix}/${entry.name}`;
        if (entry.id === null) {
          await collectFiles(path);
        } else {
          filePaths.push(path);
        }
      }

      if (items.length < pageSize) break;
      offset += items.length;
    }
  };

  try {
    await collectFiles(userId);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Erro inesperado ao listar arquivos.";
    return NextResponse.json(
      { error: `Não foi possível preparar a exclusão dos arquivos: ${message}` },
      { status: 500 }
    );
  }

  const { data: quizzes, error: quizzesError } = await admin
    .from("quizzes")
    .select("id")
    .eq("user_id", userId);
  if (quizzesError) {
    return NextResponse.json(
      { error: "Não foi possível carregar os quizzes para excluir seus domínios." },
      { status: 500 }
    );
  }

  const quizIds = (quizzes ?? []).map((quiz) => quiz.id);
  if (quizIds.length > 0) {
    const { data: domains, error: domainsError } = await admin
      .from("quiz_domains")
      .select("hostname")
      .in("quiz_id", quizIds);
    if (domainsError) {
      return NextResponse.json(
        { error: "Não foi possível carregar os domínios próprios do cliente." },
        { status: 500 }
      );
    }

    if ((domains ?? []).length > 0 && !isVercelDomainsConfigured()) {
      return NextResponse.json(
        {
          error:
            "Configure a integração Vercel antes de excluir uma conta com domínios próprios.",
        },
        { status: 503 }
      );
    }

    for (const domain of domains ?? []) {
      try {
        const result = await requestVercelDomain("remove", domain.hostname);
        if (!result.ok && result.status !== 404) {
          return NextResponse.json(
            {
              error:
                result.data.error?.message ||
                `Não foi possível remover o domínio ${domain.hostname} da Vercel. Alguns domínios anteriores podem já ter sido removidos; tente novamente.`,
            },
            { status: 502 }
          );
        }
      } catch (error) {
        console.error("Could not remove customer domain before account deletion.", {
          hostname: domain.hostname,
          error,
        });
        return NextResponse.json(
          {
            error: `Não foi possível conectar à Vercel para remover ${domain.hostname}.`,
          },
          { status: 502 }
        );
      }
    }
  }

  for (let index = 0; index < filePaths.length; index += 100) {
    const { error } = await bucket.remove(filePaths.slice(index, index + 100));
    if (error) {
      return NextResponse.json(
        { error: `Não foi possível excluir os arquivos do cliente: ${error.message}` },
        { status: 500 }
      );
    }
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId, false);
  if (deleteError) {
    return NextResponse.json(
      {
        error: `Os arquivos do cliente foram removidos, mas não foi possível excluir a conta: ${deleteError.message}`,
      },
      { status: 500 }
    );
  }

  return NextResponse.json({ deletedUserId: userId });
}
