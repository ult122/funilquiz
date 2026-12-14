import { NextResponse } from "next/server";
import { z } from "zod";
import {
  buildQuizAnalytics,
  type QuizAnalyticsQuestion,
  type QuizAnalyticsSession,
  type QuizAnalyticsVersion,
} from "@/lib/quiz/analytics";
import type { QuestionType } from "@/lib/quiz/types";
import { createClient } from "@/lib/supabase/server";
import { getQuizOwnerFeatures } from "@/lib/billing/entitlements";
import {
  getAnalyticsSince,
  parseAnalyticsPeriod,
} from "@/lib/quiz/analyticsPeriod";

const uuidSchema = z.string().uuid();
const answerFilterSchema = z.string().min(1).max(512);
const PAGE_SIZE = 500;
const questionTypes = new Set<QuestionType>([
  "single_choice",
  "multiple_choice",
  "short_text",
  "long_text",
  "name",
  "email",
  "phone",
  "number",
  "date",
  "rating",
  "image_question",
  "image_choice",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseSnapshotQuestions(snapshot: unknown): QuizAnalyticsQuestion[] | null {
  if (!isRecord(snapshot) || !Array.isArray(snapshot.questions)) return null;

  const questions: QuizAnalyticsQuestion[] = [];
  for (const rawQuestion of snapshot.questions) {
    if (
      !isRecord(rawQuestion) ||
      typeof rawQuestion.id !== "string" ||
      typeof rawQuestion.title !== "string" ||
      typeof rawQuestion.type !== "string" ||
      !questionTypes.has(rawQuestion.type as QuestionType) ||
      typeof rawQuestion.position !== "number" ||
      !Array.isArray(rawQuestion.options)
    ) {
      return null;
    }

    const options: { id: string; label: string }[] = [];
    for (const rawOption of rawQuestion.options) {
      if (
        !isRecord(rawOption) ||
        typeof rawOption.id !== "string" ||
        typeof rawOption.label !== "string"
      ) {
        return null;
      }
      options.push({ id: rawOption.id, label: rawOption.label });
    }

    questions.push({
      id: rawQuestion.id,
      title: rawQuestion.title,
      type: rawQuestion.type as QuestionType,
      position: rawQuestion.position,
      options,
    });
  }
  return questions;
}

interface AnalyticsSessionRow {
  version_id: string | null;
  status: string;
  current_question_id: string | null;
  started_at: string;
  quiz_answers:
    | {
        question_id: string;
        answer_value: unknown;
        answer_text: string | null;
      }[]
    | null;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: "ID de quiz inválido" }, { status: 400 });
  }

  const url = new URL(request.url);
  const period = parseAnalyticsPeriod(url.searchParams.get("period"));
  if (!period) {
    return NextResponse.json({ error: "Período inválido" }, { status: 400 });
  }
  const now = new Date();
  const since = getAnalyticsSince(period, now);
  const rawFilterQuestionId = url.searchParams.get("questionId");
  const rawFilterAnswer = url.searchParams.get("answer");
  if (
    (rawFilterQuestionId === null) !== (rawFilterAnswer === null) ||
    (rawFilterQuestionId !== null &&
      !uuidSchema.safeParse(rawFilterQuestionId).success) ||
    (rawFilterAnswer !== null &&
      !answerFilterSchema.safeParse(rawFilterAnswer).success)
  ) {
    return NextResponse.json({ error: "Filtro de resposta inválido" }, { status: 400 });
  }
  const filterQuestionId = rawFilterQuestionId ?? undefined;
  const filterAnswer = rawFilterAnswer ?? undefined;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { data: quiz, error: quizError } = await supabase
    .from("quizzes")
    .select("id")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (quizError) {
    return NextResponse.json({ error: quizError.message }, { status: 500 });
  }
  if (!quiz) {
    return NextResponse.json({ error: "Quiz não encontrado" }, { status: 404 });
  }
  const features = await getQuizOwnerFeatures(id);

  const { error: abandonedError } = await supabase.rpc(
    "mark_abandoned_sessions_for_owner",
    { p_quiz_id: id }
  );
  if (abandonedError) {
    return NextResponse.json({ error: abandonedError.message }, { status: 500 });
  }

  const { data: versionRows, error: versionsError } = await supabase
    .from("quiz_versions")
    .select("id, version_number, snapshot")
    .eq("quiz_id", id)
    .order("version_number", { ascending: true });

  if (versionsError) {
    return NextResponse.json({ error: versionsError.message }, { status: 500 });
  }

  const versions: QuizAnalyticsVersion[] = [];
  for (const row of versionRows ?? []) {
    const questions = parseSnapshotQuestions(row.snapshot);
    if (!questions) {
      return NextResponse.json(
        { error: "Não foi possível ler uma versão publicada deste quiz." },
        { status: 500 }
      );
    }
    versions.push({
      id: row.id,
      versionNumber: row.version_number,
      questions,
    });
  }

  const sessions: QuizAnalyticsSession[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    let sessionsQuery = supabase
      .from("quiz_sessions")
      .select(
        "version_id, status, current_question_id, started_at, quiz_answers(question_id, answer_value, answer_text)"
      )
      .eq("quiz_id", id)
      .order("started_at", { ascending: true })
      .order("id", { ascending: true });

    if (since) sessionsQuery = sessionsQuery.gte("started_at", since);
    if (!features.partialResponses) sessionsQuery = sessionsQuery.eq("status", "completed");

    const { data: rows, error: sessionsError } = await sessionsQuery.range(
      offset,
      offset + PAGE_SIZE - 1
    );

    if (sessionsError) {
      return NextResponse.json({ error: sessionsError.message }, { status: 500 });
    }

    const page = (rows ?? []) as AnalyticsSessionRow[];
    sessions.push(
      ...page.map((row) => ({
        version_id: row.version_id,
        status: row.status,
        current_question_id: row.current_question_id,
        started_at: row.started_at,
        answers: row.quiz_answers ?? [],
      }))
    );
    if (page.length < PAGE_SIZE) break;
  }

  const baseAnalytics = buildQuizAnalytics(sessions, versions, {}, period, now);
  if (filterQuestionId && filterAnswer) {
    const dimension = baseAnalytics.filterQuestions.find(
      (question) => question.questionId === filterQuestionId
    );
    if (!dimension?.answers.some((answer) => answer.value === filterAnswer)) {
      return NextResponse.json(
        { error: "A resposta selecionada não existe neste quiz." },
        { status: 400 }
      );
    }
  }

  const analytics =
    filterQuestionId && filterAnswer
      ? buildQuizAnalytics(sessions, versions, {
          questionId: filterQuestionId,
          answer: filterAnswer,
        }, period, now)
      : baseAnalytics;

  return NextResponse.json({
    mode: "single",
    analytics,
  });
}
