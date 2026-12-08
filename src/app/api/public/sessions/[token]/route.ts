import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import type { PublishedQuizSnapshot, QuizAnswerValue } from "@/lib/quiz/types";
import { buildQuestionPath } from "@/lib/quiz/flow";
import { calculateQuizReport } from "@/lib/quiz/results";
import { mergeSettingsConfig } from "@/lib/quiz/themes";

const uuidSchema = z.string().uuid();

const patchSessionSchema = z.object({
  action: z.enum(["consent", "complete"]),
  currentQuestionId: z.string().uuid().nullable().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!uuidSchema.safeParse(token).success) {
    return NextResponse.json({ error: "Token inválido" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: session, error } = await admin
    .from("quiz_sessions")
    .select("*")
    .eq("resume_token", token)
    .maybeSingle();

  if (error || !session) {
    return NextResponse.json({ error: "Sessão não encontrada" }, { status: 404 });
  }

  if (session.status === "completed") {
    return NextResponse.json({
      resumable: false,
      status: "completed",
    });
  }

  const { data: answers } = await admin
    .from("quiz_answers")
    .select("*")
    .eq("session_id", session.id)
    .order("answered_at", { ascending: true });

  return NextResponse.json({
    resumable: true,
    session: {
      id: session.id,
      quizId: session.quiz_id,
      status: session.status,
      currentQuestionId: session.current_question_id,
      consentGiven: session.consent_given,
      answeredCount: session.answered_count,
      totalQuestions: session.total_questions,
      startedAt: session.started_at,
      lastActivityAt: session.last_activity_at,
    },
    answers: answers ?? [],
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!uuidSchema.safeParse(token).success) {
    return NextResponse.json({ error: "Token inválido" }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = patchSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Ação inválida" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: session, error: sessionError } = await admin
    .from("quiz_sessions")
    .select("id, status, version_id")
    .eq("resume_token", token)
    .maybeSingle();

  if (sessionError) {
    return NextResponse.json({ error: sessionError.message }, { status: 500 });
  }
  if (!session) {
    return NextResponse.json({ error: "Sessão não encontrada" }, { status: 404 });
  }

  const nowIso = new Date().toISOString();

  if (parsed.data.action === "consent") {
    const { error } = await admin
      .from("quiz_sessions")
      .update({
        consent_given: true,
        consent_at: nowIso,
        last_activity_at: nowIso,
      })
      .eq("id", session.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, consentGiven: true });
  }

  // action === "complete"
  let reportSnapshot = null;
  if (session.version_id) {
    const { data: version, error: versionError } = await admin
      .from("quiz_versions")
      .select("snapshot")
      .eq("id", session.version_id)
      .maybeSingle();

    if (versionError) {
      return NextResponse.json({ error: versionError.message }, { status: 500 });
    }

    if (version?.snapshot) {
      const snapshot = version.snapshot as PublishedQuizSnapshot;
      const reportConfig = mergeSettingsConfig(snapshot.settings).report;
      if (reportConfig.enabled) {
        const { data: answerRows, error: answersError } = await admin
          .from("quiz_answers")
          .select("question_id, answer_value")
          .eq("session_id", session.id);

        if (answersError) {
          return NextResponse.json({ error: answersError.message }, { status: 500 });
        }

        const answers: Record<string, QuizAnswerValue> = {};
        for (const row of answerRows ?? []) {
          answers[row.question_id] = row.answer_value as QuizAnswerValue;
        }
        const activeQuestionIds = new Set(buildQuestionPath(snapshot.questions, answers));
        const activeQuestions = snapshot.questions.filter((question) =>
          activeQuestionIds.has(question.id)
        );
        reportSnapshot = calculateQuizReport(
          activeQuestions,
          reportConfig,
          answers
        );
      }
    }
  }

  const sessionUpdates = {
    status: "completed",
    completed_at: nowIso,
    abandoned_at: null,
    last_activity_at: nowIso,
    current_question_id: parsed.data.currentQuestionId ?? null,
  };
  let { error } = await admin
    .from("quiz_sessions")
    .update({ ...sessionUpdates, report_snapshot: reportSnapshot })
    .eq("id", session.id);

  if (error) {
    if (
      (error.code === "42703" || error.code === "PGRST204") &&
      error.message.includes("report_snapshot")
    ) {
      if (reportSnapshot) {
        return NextResponse.json(
          {
            error:
              "O banco ainda não tem suporte a resultados personalizados. Execute supabase/migrations/005_quiz_report_snapshot.sql no Supabase.",
          },
          { status: 503 }
        );
      }

      ({ error } = await admin
        .from("quiz_sessions")
        .update(sessionUpdates)
        .eq("id", session.id));
    }
  }

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    status: "completed",
    completedAt: nowIso,
    reportSnapshot,
  });
}
