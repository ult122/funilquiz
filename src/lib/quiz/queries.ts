import "server-only";
import { createClient } from "@/lib/supabase/server";
import { mergeSettingsConfig, mergeThemeConfig } from "./themes";
import type {
  DashboardKPIs,
  QuizListItem,
  QuizOption,
  QuizQuestion,
  QuizRecord,
} from "./types";
import { getAccountFeatures } from "@/lib/billing/entitlements";

export async function getAuthenticatedUser() {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;
  return user;
}

export async function getDashboardData(userId: string): Promise<{
  kpis: DashboardKPIs;
  quizzes: QuizListItem[];
}> {
  const supabase = await createClient();
  const features = await getAccountFeatures(userId);

  // Atualiza status de abandono por inatividade antes de calcular os KPIs
  try {
    // A permissÃ£o global foi removida; a atualizaÃ§Ã£o por proprietÃ¡rio ocorre apÃ³s carregar os quizzes.
  } catch {
    // Segue normalmente caso a função ainda não tenha sido aplicada
  }

  const { data: quizzesRaw, error: quizzesError } = await supabase
    .from("quizzes")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (quizzesError || !quizzesRaw) {
    return {
      kpis: {
        quizzesCreated: 0,
        quizzesPublished: 0,
        totalViews: 0,
        totalParticipants: 0,
        completedResponses: 0,
        partialResponses: 0,
        completionRate: 0,
        abandonmentRate: 0,
      },
      quizzes: [],
    };
  }

  await Promise.all(
    quizzesRaw.map((quiz) =>
      supabase.rpc("mark_abandoned_sessions_for_owner", { p_quiz_id: quiz.id })
    )
  );

  const quizIds = quizzesRaw.map((q) => q.id);
  let sessions: {
    id: string;
    quiz_id: string;
    status: string;
    answered_count: number;
  }[] = [];

  if (quizIds.length > 0) {
    const { data: sessionRows } = await supabase
      .from("quiz_sessions")
      .select("id, quiz_id, status, answered_count")
      .in("quiz_id", quizIds);
    sessions = features.partialResponses
      ? sessionRows ?? []
      : (sessionRows ?? []).filter((session) => session.status === "completed");
  }

  const sessionMap = new Map<
    string,
    { total: number; completed: number; partial: number; abandoned: number }
  >();

  for (const s of sessions) {
    const entry = sessionMap.get(s.quiz_id) ?? {
      total: 0,
      completed: 0,
      partial: 0,
      abandoned: 0,
    };
    entry.total += 1;
    if (s.status === "completed") {
      entry.completed += 1;
    } else if (s.status === "abandoned") {
      entry.abandoned += 1;
      if (s.answered_count > 0) {
        entry.partial += 1;
      }
    } else if (s.answered_count > 0 || s.status === "in_progress") {
      entry.partial += 1;
    }
    sessionMap.set(s.quiz_id, entry);
  }

  let totalViews = 0;
  let totalParticipants = 0;
  let completedResponses = 0;
  let partialResponses = 0;
  let abandonedCount = 0;

  const quizzes: QuizListItem[] = quizzesRaw.map((q) => {
    const stats = sessionMap.get(q.id) ?? {
      total: 0,
      completed: 0,
      partial: 0,
      abandoned: 0,
    };
    totalViews += Number(q.views_count ?? 0);
    totalParticipants += stats.total;
    completedResponses += stats.completed;
    partialResponses += stats.partial;
    abandonedCount += stats.abandoned;

    return {
      ...q,
      views_count: Number(q.views_count ?? 0),
      theme_config: mergeThemeConfig(q.theme_config),
      settings_config: mergeSettingsConfig(q.settings_config),
      participantsCount: stats.total,
      completedCount: stats.completed,
      partialCount: stats.partial,
    };
  });

  const quizzesCreated = quizzes.length;
  const quizzesPublished = quizzes.filter((q) => q.status === "published").length;
  const completionRate =
    totalParticipants > 0
      ? Math.round((completedResponses / totalParticipants) * 1000) / 10
      : 0;
  const abandonmentRate =
    totalParticipants > 0
      ? Math.round((abandonedCount / totalParticipants) * 1000) / 10
      : 0;

  return {
    kpis: {
      quizzesCreated,
      quizzesPublished,
      totalViews,
      totalParticipants,
      completedResponses,
      partialResponses,
      completionRate,
      abandonmentRate,
    },
    quizzes,
  };
}

export async function getQuizWithQuestions(
  quizId: string,
  _userId: string
): Promise<{ quiz: QuizRecord; questions: QuizQuestion[] } | null> {
  const supabase = await createClient();

  const { data: quiz, error } = await supabase
    .from("quizzes")
    .select("*")
    .eq("id", quizId)
    .single();

  if (error || !quiz) return null;

  const { data: questionRows } = await supabase
    .from("quiz_questions")
    .select("*")
    .eq("quiz_id", quizId)
    .order("position", { ascending: true });

  const questionIds = (questionRows ?? []).map((q) => q.id);
  let optionRows: QuizOption[] = [];

  if (questionIds.length > 0) {
    const { data: opts } = await supabase
      .from("quiz_options")
      .select("*")
      .in("question_id", questionIds)
      .order("position", { ascending: true });
    optionRows = (opts ?? []) as QuizOption[];
  }

  const optionsByQuestion = new Map<string, QuizOption[]>();
  for (const opt of optionRows) {
    const list = optionsByQuestion.get(opt.question_id) ?? [];
    list.push(opt);
    optionsByQuestion.set(opt.question_id, list);
  }

  const questions: QuizQuestion[] = (questionRows ?? []).map((q) => ({
    ...q,
    validation_config: q.validation_config ?? {},
    appearance_config: q.appearance_config ?? {},
    behavior_config: q.behavior_config ?? {},
    options: optionsByQuestion.get(q.id) ?? [],
  }));

  return {
    quiz: {
      ...quiz,
      views_count: Number(quiz.views_count ?? 0),
      theme_config: mergeThemeConfig(quiz.theme_config),
      settings_config: mergeSettingsConfig(quiz.settings_config),
    },
    questions,
  };
}
