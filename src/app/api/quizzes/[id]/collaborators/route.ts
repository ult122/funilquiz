import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const inviteSchema = z.object({ email: z.string().trim().email().max(254) });

async function getOwnerContext(id: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { response: NextResponse.json({ error: "Não autenticado." }, { status: 401 }) };
  const { data: quiz } = await supabase.from("quizzes").select("id, user_id").eq("id", id).maybeSingle();
  if (!quiz) return { response: NextResponse.json({ error: "Quiz não encontrado." }, { status: 404 }) };
  if (quiz.user_id !== user.id) return { response: NextResponse.json({ error: "Somente o proprietário pode gerenciar colaboradores." }, { status: 403 }) };
  const { data: profile } = await supabase.from("profiles").select("plan, billing_status, admin_plan_override").eq("id", user.id).maybeSingle();
  const effectivePlan = profile?.admin_plan_override ?? (profile?.billing_status === "authorized" ? profile.plan : "free");
  if (effectivePlan !== "business") {
    return { response: NextResponse.json({ error: "Edição compartilhada está disponível no plano Business." }, { status: 403 }) };
  }
  return { supabase, user, quiz };
}

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const owner = await getOwnerContext(id);
  if ("response" in owner) return owner.response;
  const admin = createAdminClient();
  const { data, error } = await admin.from("quiz_collaborators").select("id, email, created_at").eq("quiz_id", id).order("created_at");
  if (error) return NextResponse.json({ error: "Não foi possível carregar os colaboradores." }, { status: 500 });
  return NextResponse.json({ collaborators: data ?? [], editorUrl: `/quizzes/${id}/edit` });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const owner = await getOwnerContext(id);
  if ("response" in owner) return owner.response;
  const body = await request.json().catch(() => null);
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Informe um e-mail válido." }, { status: 400 });
  const email = parsed.data.email.toLowerCase();
  if (email === owner.user.email?.toLowerCase()) return NextResponse.json({ error: "Você já é o proprietário deste quiz." }, { status: 400 });
  const admin = createAdminClient();
  const { data, error } = await admin.from("quiz_collaborators").insert({
    quiz_id: id,
    owner_user_id: owner.user.id,
    email,
  }).select("id, email, created_at").single();
  if (error?.code === "23505") return NextResponse.json({ error: "Este e-mail já tem acesso ao quiz." }, { status: 409 });
  if (error || !data) return NextResponse.json({ error: "Não foi possível compartilhar o quiz." }, { status: 500 });
  return NextResponse.json({ collaborator: data, editorUrl: `/quizzes/${id}/edit` }, { status: 201 });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const owner = await getOwnerContext(id);
  if ("response" in owner) return owner.response;
  const collaboratorId = new URL(request.url).searchParams.get("collaboratorId");
  if (!collaboratorId) return NextResponse.json({ error: "Colaborador inválido." }, { status: 400 });
  const admin = createAdminClient();
  const { error } = await admin.from("quiz_collaborators").delete().eq("id", collaboratorId).eq("quiz_id", id).eq("owner_user_id", owner.user.id);
  if (error) return NextResponse.json({ error: "Não foi possível remover o colaborador." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
