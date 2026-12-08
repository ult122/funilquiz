import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdministratorAccess } from "@/lib/auth/account";
import { createAdminClient } from "@/lib/supabase/admin";

const uuidSchema = z.string().uuid();

export async function GET(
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

  const admin = createAdminClient();
  const { data: quizzes, error: quizzesError } = await admin
    .from("quizzes")
    .select("id, title, slug, status, views_count, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (quizzesError) {
    return NextResponse.json({ error: quizzesError.message }, { status: 500 });
  }

  const quizIds = (quizzes ?? []).map((quiz) => quiz.id);
  const { data: sessions, error: sessionsError } =
    quizIds.length > 0
      ? await admin
          .from("quiz_sessions")
          .select("quiz_id, status")
          .in("quiz_id", quizIds)
      : { data: [], error: null };

  if (sessionsError) {
    return NextResponse.json({ error: sessionsError.message }, { status: 500 });
  }

  const counts = new Map<string, { total: number; completed: number }>();
  for (const session of sessions ?? []) {
    const count = counts.get(session.quiz_id) ?? { total: 0, completed: 0 };
    count.total++;
    if (session.status === "completed") count.completed++;
    counts.set(session.quiz_id, count);
  }

  return NextResponse.json({
    quizzes: (quizzes ?? []).map((quiz) => ({
      ...quiz,
      ...(counts.get(quiz.id) ?? { total: 0, completed: 0 }),
    })),
  });
}
