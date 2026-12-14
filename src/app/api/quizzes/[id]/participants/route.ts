import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getQuizOwnerFeatures } from "@/lib/billing/entitlements";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { data: quiz } = await supabase
    .from("quizzes")
    .select("id, title, slug, inactivity_timeout_minutes")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (!quiz) {
    return NextResponse.json({ error: "Quiz não encontrado" }, { status: 404 });
  }
  const features = await getQuizOwnerFeatures(id);

  try {
    await supabase.rpc("mark_abandoned_sessions_for_owner", { p_quiz_id: id });
  } catch {
    // Segue normalmente se RPC não existir
  }

  const url = new URL(request.url);
  const statusFilter = url.searchParams.get("status") ?? "all";
  const search = (url.searchParams.get("q") ?? "").trim().toLowerCase();

  let query = supabase
    .from("quiz_sessions")
    .select("*, quiz_answers(*)")
    .eq("quiz_id", id)
    .order("last_activity_at", { ascending: false });

  if (!features.partialResponses) query = query.eq("status", "completed");

  if (statusFilter === "in_progress") {
    query = query.in("status", ["started", "in_progress"]);
  } else if (statusFilter === "completed") {
    query = query.eq("status", "completed");
  } else if (statusFilter === "abandoned") {
    query = query.eq("status", "abandoned");
  }

  const { data: rows, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const filtered = (rows ?? []).filter((s) => {
    if (!search) return true;
    const name = (s.respondent_name ?? "").toLowerCase();
    const email = (s.respondent_email ?? "").toLowerCase();
    const phone = (s.respondent_phone ?? "").toLowerCase();
    return (
      name.includes(search) || email.includes(search) || phone.includes(search)
    );
  });

  return NextResponse.json({
    quiz,
    sessions: filtered.map((s) => ({
      ...s,
      answers: s.quiz_answers ?? [],
    })),
  });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const url = new URL(request.url);
  const sessionId = url.searchParams.get("sessionId");
  if (!sessionId) {
    return NextResponse.json({ error: "sessionId obrigatório" }, { status: 400 });
  }

  const { data: quiz } = await supabase
    .from("quizzes")
    .select("id")
    .eq("id", id)
    .eq("user_id", user.id)
    .single();

  if (!quiz) {
    return NextResponse.json({ error: "Quiz não encontrado" }, { status: 404 });
  }

  const features = await getQuizOwnerFeatures(id);

  let query = supabase
    .from("quiz_sessions")
    .delete()
    .eq("id", sessionId)
    .eq("quiz_id", id);
  if (!features.partialResponses) query = query.eq("status", "completed");
  const { error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
