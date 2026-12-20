import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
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
  const action = url.searchParams.get("action");
  if (action === "delete-answers" || action === "delete-participants") {
    const body = await request.json().catch(() => null);
    const sessionIds = Array.isArray(body?.sessionIds)
      ? [...new Set(body.sessionIds.filter((value: unknown) => typeof value === "string" && value.length > 0))]
      : [];

    if (sessionIds.length === 0 || sessionIds.length > 500) {
      return NextResponse.json({ error: "Selecione entre 1 e 500 participantes" }, { status: 400 });
    }

    const { data: quiz } = await supabase
      .from("quizzes")
      .select("id")
      .eq("id", id)
      .eq("user_id", user.id)
      .single();

    if (!quiz) {
      return NextResponse.json({ error: "Quiz nÃ£o encontrado" }, { status: 404 });
    }

    const features = await getQuizOwnerFeatures(id);
    let ownedSessions = supabase
      .from("quiz_sessions")
      .select("id")
      .eq("quiz_id", id)
      .in("id", sessionIds);
    if (!features.partialResponses) ownedSessions = ownedSessions.eq("status", "completed");
    const { data: rows, error: sessionsError } = await ownedSessions;
    if (sessionsError) {
      return NextResponse.json({ error: sessionsError.message }, { status: 500 });
    }

    const validIds = (rows ?? []).map((row) => row.id);
    if (validIds.length === 0) {
      return NextResponse.json({ error: "Nenhum participante válido encontrado" }, { status: 404 });
    }

    const admin = createAdminClient();
    if (action === "delete-participants") {
      const { data: deletedSessions, error: deleteError } = await admin
        .from("quiz_sessions")
        .delete()
        .eq("quiz_id", id)
        .in("id", validIds)
        .select("id");
      if (deleteError) {
        return NextResponse.json({ error: deleteError.message }, { status: 500 });
      }
      return NextResponse.json({ ok: true, sessionIds: (deletedSessions ?? []).map((session) => session.id) });
    }

    const { data: deletedAnswers, error } = await admin
      .from("quiz_answers")
      .delete()
      .in("session_id", validIds)
      .select("id");
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const { error: updateError } = await admin
      .from("quiz_sessions")
      .update({ answered_count: 0 })
      .eq("quiz_id", id)
      .in("id", validIds);
    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, sessionIds: validIds, deletedAnswers: deletedAnswers?.length ?? 0 });
  }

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
