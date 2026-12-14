import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { mergeSettingsConfig } from "@/lib/quiz/themes";
import type { PublishedQuizSnapshot } from "@/lib/quiz/types";
import { consumePublicRateLimit } from "@/lib/security/publicRateLimit";

const createSessionSchema = z.object({
  quizId: z.string().uuid(),
  versionId: z.string().uuid(),
  totalQuestions: z.number().int().min(0).optional(),
  consentGiven: z.boolean().optional(),
  utmSource: z.string().max(200).nullable().optional(),
  utmMedium: z.string().max(200).nullable().optional(),
  utmCampaign: z.string().max(200).nullable().optional(),
  utmTerm: z.string().max(200).nullable().optional(),
  utmContent: z.string().max(200).nullable().optional(),
  referrer: z.string().max(500).nullable().optional(),
});

export async function POST(request: Request) {
  const rateLimit = await consumePublicRateLimit(request, "create-session", 20);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: rateLimit.unavailable ? "Serviço temporariamente indisponível." : "Muitas tentativas. Aguarde um minuto." },
      { status: rateLimit.unavailable ? 503 : 429, headers: rateLimit.unavailable ? undefined : { "Retry-After": "60" } }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = createSessionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Dados de sessão inválidos" }, { status: 400 });

  const admin = createAdminClient();
  const { data: quiz } = await admin.from("quizzes")
    .select("id, status, published_version_id")
    .eq("id", parsed.data.quizId).eq("status", "published").maybeSingle();
  if (!quiz) return NextResponse.json({ error: "Quiz não encontrado ou não publicado" }, { status: 404 });
  if (quiz.published_version_id !== parsed.data.versionId) {
    return NextResponse.json({ error: "A versão publicada do quiz mudou. Recarregue a página." }, { status: 409 });
  }

  const { data: version, error: versionError } = await admin.from("quiz_versions")
    .select("id, quiz_id, snapshot").eq("id", parsed.data.versionId)
    .eq("quiz_id", parsed.data.quizId).maybeSingle();
  if (versionError || !version?.snapshot) return NextResponse.json({ error: "Versão do quiz inválida." }, { status: 400 });

  const snapshot = version.snapshot as PublishedQuizSnapshot;
  const settings = mergeSettingsConfig(snapshot.settings);
  const consentGiven = Boolean(parsed.data.consentGiven);
  if (settings.privacy.enabled && settings.privacy.requireConsent && !consentGiven) {
    return NextResponse.json({ error: "O consentimento é necessário para iniciar." }, { status: 403 });
  }

  const userAgent = request.headers.get("user-agent")?.slice(0, 400) ?? null;
  const { data: sessions, error } = await admin.rpc("start_quiz_session", {
    p_quiz_id: parsed.data.quizId,
    p_version_id: parsed.data.versionId,
    p_consent_given: consentGiven,
    p_utm_source: parsed.data.utmSource ?? null,
    p_utm_medium: parsed.data.utmMedium ?? null,
    p_utm_campaign: parsed.data.utmCampaign ?? null,
    p_utm_term: parsed.data.utmTerm ?? null,
    p_utm_content: parsed.data.utmContent ?? null,
    p_referrer: parsed.data.referrer ?? null,
    p_user_agent: userAgent,
  });
  if (error) {
    console.error("Could not start quiz session", error);
    return NextResponse.json({ error: "Erro ao iniciar a resposta." }, { status: 500 });
  }
  const session = sessions?.[0];
  if (!session) {
    return NextResponse.json({ error: "Este quiz atingiu o limite de respostas do plano. Faça upgrade para continuar." }, { status: 402 });
  }
  return NextResponse.json({
    sessionId: session.id,
    resumeToken: session.resume_token,
    startedAt: session.started_at,
    status: session.status,
  }, { status: 201 });
}
