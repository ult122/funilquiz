import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";

const createSessionSchema = z.object({
  quizId: z.string().uuid(),
  versionId: z.string().uuid(),
  totalQuestions: z.number().int().min(0),
  consentGiven: z.boolean().optional(),
  utmSource: z.string().max(200).nullable().optional(),
  utmMedium: z.string().max(200).nullable().optional(),
  utmCampaign: z.string().max(200).nullable().optional(),
  utmTerm: z.string().max(200).nullable().optional(),
  utmContent: z.string().max(200).nullable().optional(),
  referrer: z.string().max(500).nullable().optional(),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = createSessionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Dados de sessão inválidos" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: quiz } = await admin
    .from("quizzes")
    .select("id, status")
    .eq("id", parsed.data.quizId)
    .eq("status", "published")
    .maybeSingle();

  if (!quiz) {
    return NextResponse.json(
      { error: "Quiz não encontrado ou não publicado" },
      { status: 404 }
    );
  }

  const nowIso = new Date().toISOString();
  const userAgent = request.headers.get("user-agent")?.slice(0, 400) ?? null;

  const { data: session, error } = await admin
    .from("quiz_sessions")
    .insert({
      quiz_id: parsed.data.quizId,
      version_id: parsed.data.versionId,
      status: "started",
      consent_given: Boolean(parsed.data.consentGiven),
      consent_at: parsed.data.consentGiven ? nowIso : null,
      utm_source: parsed.data.utmSource ?? null,
      utm_medium: parsed.data.utmMedium ?? null,
      utm_campaign: parsed.data.utmCampaign ?? null,
      utm_term: parsed.data.utmTerm ?? null,
      utm_content: parsed.data.utmContent ?? null,
      referrer: parsed.data.referrer ?? null,
      user_agent: userAgent,
      total_questions: parsed.data.totalQuestions,
      answered_count: 0,
      started_at: nowIso,
      last_activity_at: nowIso,
    })
    .select("id, resume_token, started_at, status")
    .single();

  if (error || !session) {
    return NextResponse.json(
      { error: error?.message ?? "Erro ao criar sessão" },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      sessionId: session.id,
      resumeToken: session.resume_token,
      startedAt: session.started_at,
      status: session.status,
    },
    { status: 201 }
  );
}
