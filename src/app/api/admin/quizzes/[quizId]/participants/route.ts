import { NextResponse } from "next/server";
import { z } from "zod";
import { getAdministratorAccess } from "@/lib/auth/account";
import { createAdminClient } from "@/lib/supabase/admin";

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
});
const uuidSchema = z.string().uuid();

export async function GET(
  request: Request,
  context: { params: Promise<{ quizId: string }> }
) {
  const access = await getAdministratorAccess();
  if (access.kind === "denied") {
    return NextResponse.json(
      { error: access.message },
      { status: access.status }
    );
  }

  const { quizId } = await context.params;
  if (!uuidSchema.safeParse(quizId).success) {
    return NextResponse.json({ error: "Identificador inválido." }, { status: 400 });
  }

  const url = new URL(request.url);
  const parsedPage = paginationSchema.safeParse({
    page: url.searchParams.get("page") ?? 1,
  });
  if (!parsedPage.success) {
    return NextResponse.json({ error: "Página inválida." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: quiz, error: quizError } = await admin
    .from("quizzes")
    .select("id, title, slug")
    .eq("id", quizId)
    .maybeSingle();

  if (quizError) {
    return NextResponse.json({ error: quizError.message }, { status: 500 });
  }
  if (!quiz) {
    return NextResponse.json({ error: "Quiz não encontrado." }, { status: 404 });
  }

  const pageSize = 50;
  const from = (parsedPage.data.page - 1) * pageSize;
  const { data: rows, error: sessionsError } = await admin
    .from("quiz_sessions")
    .select("*, quiz_answers(*)", { count: "exact" })
    .eq("quiz_id", quizId)
    .order("last_activity_at", { ascending: false })
    .range(from, from + pageSize - 1);

  if (sessionsError) {
    return NextResponse.json({ error: sessionsError.message }, { status: 500 });
  }

  return NextResponse.json({
    quiz,
    sessions: (rows ?? []).map((row) => ({
      ...row,
      answers: row.quiz_answers ?? [],
    })),
    page: parsedPage.data.page,
    hasMore: (rows ?? []).length === pageSize,
  });
}
