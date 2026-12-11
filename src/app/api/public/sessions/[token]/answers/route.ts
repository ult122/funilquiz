import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { questionTypeSchema } from "@/lib/quiz/validation";
import type { PublishedQuizSnapshot, QuizAnswerValue } from "@/lib/quiz/types";
import { mergeSettingsConfig } from "@/lib/quiz/themes";
import { consumePublicRateLimit } from "@/lib/security/publicRateLimit";

const uuidSchema = z.string().uuid();

const upsertAnswerSchema = z.object({
  questionId: z.string().uuid(),
  questionTitle: z.string().min(1).max(500).optional(),
  questionType: questionTypeSchema.optional(),
  answerValue: z.object({
    selectedOptionIds: z.array(z.string().max(200)).max(100).optional(),
    selectedLabels: z.array(z.string().max(500)).max(100).optional(),
    text: z.string().max(10000).optional(),
    number: z.number().finite().optional(),
    date: z.string().max(100).optional(),
    rating: z.number().finite().optional(),
  }).strict(),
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

  const rateLimit = await consumePublicRateLimit(request, `session-answer:${token}`, 90);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: rateLimit.unavailable ? "ServiÃ§o temporariamente indisponÃ­vel." : "Muitas tentativas. Aguarde um minuto." },
      { status: rateLimit.unavailable ? 503 : 429, headers: rateLimit.unavailable ? undefined : { "Retry-After": "60" } }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = upsertAnswerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Resposta inválida" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: session } = await admin
    .from("quiz_sessions")
    .select("id, status, version_id, consent_given")
    .eq("resume_token", token)
    .maybeSingle();

  if (!session) {
    return NextResponse.json({ error: "Sessão não encontrada" }, { status: 404 });
  }

  if (session.status === "completed") {
    return NextResponse.json({ error: "Esta sessÃ£o jÃ¡ foi concluÃ­da." }, { status: 409 });
  }

  const { data: version, error: versionError } = await admin
    .from("quiz_versions")
    .select("snapshot")
    .eq("id", session.version_id)
    .maybeSingle();
  if (versionError || !version?.snapshot) {
    return NextResponse.json({ error: "VersÃ£o do quiz invÃ¡lida." }, { status: 400 });
  }
  const snapshot = version.snapshot as PublishedQuizSnapshot;
  const settings = mergeSettingsConfig(snapshot.settings);
  if (settings.privacy.enabled && settings.privacy.requireConsent && !session.consent_given) {
    return NextResponse.json({ error: "O consentimento Ã© necessÃ¡rio para responder." }, { status: 403 });
  }
  const question = snapshot.questions.find((item) => item.id === parsed.data.questionId);
  if (!question) {
    return NextResponse.json({ error: "Pergunta nÃ£o pertence a esta versÃ£o do quiz." }, { status: 400 });
  }
  const value = parsed.data.answerValue as QuizAnswerValue;
  const isChoice = ["single_choice", "multiple_choice", "image_question", "image_choice"].includes(question.type);
  const selectedIds = value.selectedOptionIds ?? [];
  const optionsById = new Map(question.options.map((option) => [option.id, option]));
  if (isChoice && selectedIds.some((id) => !optionsById.has(id))) {
    return NextResponse.json({ error: "A resposta contÃ©m opÃ§Ã£o invÃ¡lida." }, { status: 400 });
  }
  if (question.type !== "multiple_choice" && selectedIds.length > 1) {
    return NextResponse.json({ error: "Esta pergunta permite apenas uma opÃ§Ã£o." }, { status: 400 });
  }
  const canonicalLabels = selectedIds.map((id) => optionsById.get(id)!.label);
  const answerText = isChoice
    ? canonicalLabels.join(", ") || null
    : (value.text ?? "").trim() || (value.number != null ? String(value.number) : null) || value.date || (value.rating != null ? String(value.rating) : null);
  const canonicalValue: QuizAnswerValue = isChoice
    ? { selectedOptionIds: selectedIds, selectedLabels: canonicalLabels }
    : value;

  const nowIso = new Date().toISOString();
  const cleanText = answerText;

  // Upsert idempotente evita duplicação por reenvio ou edição ao voltar pergunta
  const { error: upsertErr } = await admin.from("quiz_answers").upsert(
    {
      session_id: session.id,
      question_id: parsed.data.questionId,
      question_title_snapshot: question.title,
      question_type: question.type,
      answer_value: canonicalValue,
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
      (parsed.data.currentQuestionId && snapshot.questions.some((item) => item.id === parsed.data.currentQuestionId)
        ? parsed.data.currentQuestionId
        : parsed.data.questionId),
  };

  if (session.status !== "completed") {
    sessionUpdates.status = "in_progress";
    sessionUpdates.abandoned_at = null;
  }

  // Captação imediata de leads (nome, e-mail, telefone) sem esperar conclusão
  if (question.type === "name" && cleanText) {
    sessionUpdates.respondent_name = cleanText;
  } else if (question.type === "email" && cleanText) {
    sessionUpdates.respondent_email = cleanText;
  } else if (question.type === "phone" && cleanText) {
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
