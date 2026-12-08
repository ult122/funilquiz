import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getQuizWithQuestions } from "@/lib/quiz/queries";
import type { PublishedQuizSnapshot } from "@/lib/quiz/types";
import { validateFlowRoutes } from "@/lib/quiz/flow";
import { validateQuizReportConfig } from "@/lib/quiz/results";

const publishActionSchema = z.object({
  action: z.enum(["publish", "unpublish"]).default("publish"),
});

export async function POST(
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

  const body = await request.json().catch(() => ({}));
  const parsed = publishActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Ação inválida" }, { status: 400 });
  }

  const fullQuiz = await getQuizWithQuestions(id, user.id);
  if (!fullQuiz) {
    return NextResponse.json({ error: "Quiz não encontrado" }, { status: 404 });
  }

  if (parsed.data.action === "unpublish") {
    const { error: unpubErr } = await supabase
      .from("quizzes")
      .update({ status: "draft" })
      .eq("id", id)
      .eq("user_id", user.id);

    if (unpubErr) {
      return NextResponse.json({ error: unpubErr.message }, { status: 500 });
    }

    await supabase.from("quiz_history").insert({
      quiz_id: id,
      user_id: user.id,
      action: "quiz_unpublished",
    });

    return NextResponse.json({ status: "draft" });
  }

  if (fullQuiz.questions.length === 0) {
    return NextResponse.json(
      { error: "Adicione pelo menos uma pergunta antes de publicar." },
      { status: 400 }
    );
  }

  const flowError = validateFlowRoutes(fullQuiz.questions);
  if (flowError) {
    return NextResponse.json({ error: flowError }, { status: 400 });
  }
  const reportError = validateQuizReportConfig(fullQuiz.quiz.settings_config.report);
  if (reportError) {
    return NextResponse.json({ error: reportError }, { status: 400 });
  }

  const { data: latestVersion } = await supabase
    .from("quiz_versions")
    .select("version_number")
    .eq("quiz_id", id)
    .order("version_number", { ascending: false })
    .limit(1)
    .maybeSingle();

  const nextVersionNumber = (latestVersion?.version_number ?? 0) + 1;
  const nowIso = new Date().toISOString();

  // Cria o registro de versão com snapshot congelado para o renderizador público
  const snapshotBase: Omit<PublishedQuizSnapshot, "versionId"> = {
    quizId: fullQuiz.quiz.id,
    versionNumber: nextVersionNumber,
    title: fullQuiz.quiz.title,
    slug: fullQuiz.quiz.slug,
    description: fullQuiz.quiz.description,
    theme: fullQuiz.quiz.theme_config,
    settings: fullQuiz.quiz.settings_config,
    questions: fullQuiz.questions,
    publishedAt: nowIso,
  };

  const { data: versionRow, error: verErr } = await supabase
    .from("quiz_versions")
    .insert({
      quiz_id: id,
      version_number: nextVersionNumber,
      snapshot: snapshotBase,
      published_at: nowIso,
    })
    .select("id, version_number")
    .single();

  if (verErr || !versionRow) {
    return NextResponse.json(
      { error: verErr?.message ?? "Erro ao criar versão publicada" },
      { status: 500 }
    );
  }

  const { error: pubErr } = await supabase
    .from("quizzes")
    .update({
      status: "published",
      published_version_id: versionRow.id,
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (pubErr) {
    return NextResponse.json({ error: pubErr.message }, { status: 500 });
  }

  await supabase.from("quiz_history").insert({
    quiz_id: id,
    user_id: user.id,
    action: "quiz_published",
    metadata: { versionId: versionRow.id, versionNumber: nextVersionNumber },
  });

  return NextResponse.json({
    status: "published",
    versionId: versionRow.id,
    versionNumber: versionRow.version_number,
    slug: fullQuiz.quiz.slug,
  });
}
