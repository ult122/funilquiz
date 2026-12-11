import { NextResponse } from "next/server";
import { buildQuizAnalyticsOverview } from "@/lib/quiz/analytics";
import { createClient } from "@/lib/supabase/server";
import {
  getAnalyticsSince,
  parseAnalyticsPeriod,
} from "@/lib/quiz/analyticsPeriod";

const PAGE_SIZE = 500;

interface QuizSessionRow {
  quiz_id: string;
  status: string;
  started_at: string;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const period = parseAnalyticsPeriod(url.searchParams.get("period"));
  if (!period) {
    return NextResponse.json({ error: "Período inválido" }, { status: 400 });
  }
  const now = new Date();
  const since = getAnalyticsSince(period, now);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { data: quizzes, error: quizzesError } = await supabase
    .from("quizzes")
    .select("id, title")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (quizzesError) {
    return NextResponse.json({ error: quizzesError.message }, { status: 500 });
  }

  const quizRows = quizzes ?? [];
  const quizIds = quizRows.map((quiz) => quiz.id);
  if (quizIds.length === 0) {
    return NextResponse.json({
      mode: "all",
      ...buildQuizAnalyticsOverview([], []),
    });
  }

  const abandonmentResults = await Promise.all(
    quizIds.map((quizId) =>
      supabase.rpc("mark_abandoned_sessions_for_owner", { p_quiz_id: quizId })
    )
  );
  const failedAbandonmentUpdate = abandonmentResults.find(
    (result) => result.error
  );
  if (failedAbandonmentUpdate?.error) {
    return NextResponse.json(
      { error: failedAbandonmentUpdate.error.message },
      { status: 500 }
    );
  }

  const sessions: QuizSessionRow[] = [];

  for (let offset = 0; ; offset += PAGE_SIZE) {
    let sessionsQuery = supabase
      .from("quiz_sessions")
      .select("quiz_id, status, started_at")
      .in("quiz_id", quizIds)
      .order("started_at", { ascending: true })
      .order("id", { ascending: true });

    if (since) sessionsQuery = sessionsQuery.gte("started_at", since);

    const { data: rows, error: sessionsError } = await sessionsQuery.range(
      offset,
      offset + PAGE_SIZE - 1
    );

    if (sessionsError) {
      return NextResponse.json(
        { error: sessionsError.message },
        { status: 500 }
      );
    }

    const page = (rows ?? []) as QuizSessionRow[];
    sessions.push(...page);

    if (page.length < PAGE_SIZE) break;
  }

  const overview = buildQuizAnalyticsOverview(
    quizRows.map((quiz) => ({ quizId: quiz.id, title: quiz.title })),
    sessions,
    period,
    now
  );

  return NextResponse.json({
    mode: "all",
    ...overview,
  });
}
