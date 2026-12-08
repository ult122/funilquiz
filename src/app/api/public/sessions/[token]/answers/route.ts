import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { questionTypeSchema } from "@/lib/quiz/validation";

const uuidSchema = z.string().uuid();

const upsertAnswerSchema = z.object({
  questionId: z.string().uuid(),
  questionTitle: z.string().min(1).max(500),
  questionType: questionTypeSchema,
  answerValue: z.record(z.string(), z.unknown()),
  answerText: z.string().max(10000).nullable().optional(),
  currentQuestionId: z.string().uuid().nullable().optional(),
});

export async function PUT(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  if (!uuidSchema.safeParse(token).success) {
    return NextResponse.json({ error: "Token inválido" }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  const parsed = upsertAnswerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Resposta inválida" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: session } = await admin
    .from("quiz_sessions")
    .select("id, status")
    .eq("resume_token", token)
    .maybeSingle();

  if (!session) {
    return NextResponse.json({ error: "Sessão não encontrada" }, { status: 404 });
  }

  const nowIso = new Date().toISOString();
  const cleanText = (parsed.data.answerText ?? "").trim() || null;

  // Upsert idempotente evita duplicação por reenvio ou edição ao voltar pergunta
  const { error: upsertErr } = await admin.from("quiz_answers").upsert(
    {
      session_id: session.id,
      question_id: parsed.data.questionId,
      question_title_snapshot: parsed.data.questionTitle,
      question_type: parsed.data.questionType,
      answer_value: parsed.data.answerValue,
      answer_text: cleanText,
      updated_at: nowIso,
    },
    { onConflict: "session_id,question_id" }
  );

  if (upsertErr) {
    return NextResponse.json({ error: upsertErr.message }, { status: 500 });
  }

  // Reconta quantas perguntas têm resposta preenchida na sessão
  const { count } = await admin
    .from("quiz_answers")
    .select("id", { count: "exact", head: true })
    .eq("session_id", session.id)
    .not("answer_text", "is", null);

  const sessionUpdates: Record<string, unknown> = {
    last_activity_at: nowIso,
    answered_count: count ?? 0,
    current_question_id:
      parsed.data.currentQuestionId ?? parsed.data.questionId,
  };

  if (session.status !== "completed") {
    sessionUpdates.status = "in_progress";
    sessionUpdates.abandoned_at = null;
  }

  // Captação imediata de leads (nome, e-mail, telefone) sem esperar conclusão
  if (parsed.data.questionType === "name" && cleanText) {
    sessionUpdates.respondent_name = cleanText;
  } else if (parsed.data.questionType === "email" && cleanText) {
    sessionUpdates.respondent_email = cleanText;
  } else if (parsed.data.questionType === "phone" && cleanText) {
    sessionUpdates.respondent_phone = cleanText;
  }

  const { error: sessionErr } = await admin
    .from("quiz_sessions")
    .update(sessionUpdates)
    .eq("id", session.id);

  if (sessionErr) {
    return NextResponse.json({ error: sessionErr.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    answeredCount: count ?? 0,
    lastActivityAt: nowIso,
  });
}
