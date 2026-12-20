import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { QUIZ_TEMPLATES } from "@/lib/quiz/templates";
import { generateUniqueSlug } from "@/lib/utils/slug";
import { DEFAULT_SETTINGS_CONFIG, DEFAULT_THEME_CONFIG } from "@/lib/quiz/themes";
import { getAccountFeatures } from "@/lib/billing/entitlements";
import { getCurrentAccount } from "@/lib/auth/account";

const createQuizSchema = z.object({
  title: z.string().trim().min(1, "Informe um nome para o quiz").max(160),
  description: z.string().trim().max(500).optional(),
  templateId: z.string().optional(),
  creationMode: z.enum(["manual", "ai", "visual"]).optional(),
});

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("quizzes")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ quizzes: data ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createQuizSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Dados inválidos" },
      { status: 400 }
    );
  }

  const account = await getCurrentAccount();
  const isAdministrator = account.kind === "ready" && account.role === "administrator";
  const creationMode = isAdministrator ? parsed.data.creationMode : "visual";

  const features = await getAccountFeatures(user.id);
  if (features.quizLimit !== null) {
    const { count, error: countError } = await supabase
      .from("quizzes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);
    if (countError) return NextResponse.json({ error: "Não foi possível verificar o limite de quizzes." }, { status: 500 });
    if ((count ?? 0) >= features.quizLimit) {
      return NextResponse.json({ error: "O plano Free permite criar apenas 1 quiz. Faça upgrade para criar mais." }, { status: 403 });
    }
  }

  const template = creationMode === "ai"
    ? QUIZ_TEMPLATES.find((item) => item.id === "blank") ?? QUIZ_TEMPLATES[0]
    : QUIZ_TEMPLATES.find((t) => t.id === parsed.data.templateId) ?? QUIZ_TEMPLATES[0];

  const slug = generateUniqueSlug(parsed.data.title);

  // The request is already authenticated above. Create the row with the
  // verified user's id through the server-only service role so quiz creation
  // does not depend on a stale/missing INSERT RLS policy in the database.
  const admin = createAdminClient();
  const { data: quiz, error: quizError } = await admin
    .from("quizzes")
    .insert({
      user_id: user.id,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      slug,
      status: "draft",
      theme_config: template?.theme ?? DEFAULT_THEME_CONFIG,
      settings_config: template?.settings ?? DEFAULT_SETTINGS_CONFIG,
      inactivity_timeout_minutes:
        template?.settings.inactivityTimeoutMinutes ?? 30,
    })
    .select("*")
    .single();

  if (quizError || !quiz) {
    return NextResponse.json(
      { error: quizError?.message ?? "Erro ao criar quiz" },
      { status: 500 }
    );
  }

  // Insere perguntas iniciais do modelo escolhido
  const initialQuestions = creationMode === "ai" ? [] : template.questions;
  for (let i = 0; i < initialQuestions.length; i++) {
    const tq = initialQuestions[i];
    const { data: insertedQuestion, error: qErr } = await supabase
      .from("quiz_questions")
      .insert({
        quiz_id: quiz.id,
        position: i,
        type: tq.type,
        title: tq.title,
        description: tq.description ?? null,
        required: tq.required,
      })
      .select("id")
      .single();

    if (qErr || !insertedQuestion) {
      return NextResponse.json(
        { error: qErr?.message ?? "Erro ao criar perguntas iniciais" },
        { status: 500 }
      );
    }

    if (tq.options && tq.options.length > 0) {
      const optionsPayload = tq.options.map((opt, idx) => ({
        question_id: insertedQuestion.id,
        position: idx,
        label: opt.label,
        value: opt.value,
        score: opt.score ?? 0,
      }));
      const { error: optErr } = await supabase
        .from("quiz_options")
        .insert(optionsPayload);
      if (optErr) {
        return NextResponse.json({ error: optErr.message }, { status: 500 });
      }
    }
  }

  await supabase.from("quiz_history").insert({
    quiz_id: quiz.id,
    user_id: user.id,
    action: "quiz_created",
    metadata: { templateId: template.id, creationMode: creationMode ?? "manual" },
  });

  return NextResponse.json({ quiz }, { status: 201 });
}
