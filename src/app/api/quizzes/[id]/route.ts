import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getQuizWithQuestions } from "@/lib/quiz/queries";
import { questionTypeSchema } from "@/lib/quiz/validation";
import { validateFlowRoutes } from "@/lib/quiz/flow";
import { slugify } from "@/lib/utils/slug";
import {
  isVercelDomainsConfigured,
  requestVercelDomain,
} from "@/lib/domains/vercel";
import { getQuizOwnerFeatures } from "@/lib/billing/entitlements";

const optionSchema = z.object({
  id: z.string().uuid(),
  position: z.number().int().min(0),
  label: z.string().min(1),
  value: z.string(),
  image_url: z.string().nullable().optional(),
  score: z.number().int().optional(),
  next_question_id: z.string().uuid().nullable().optional(),
});

const questionSchema = z.object({
  id: z.string().uuid(),
  position: z.number().int().min(0),
  type: questionTypeSchema,
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  required: z.boolean(),
  media_url: z.string().nullable().optional(),
  validation_config: z.record(z.string(), z.unknown()).optional(),
  appearance_config: z.record(z.string(), z.unknown()).optional(),
  behavior_config: z.record(z.string(), z.unknown()).optional(),
  options: z.array(optionSchema).optional(),
});

const updateQuizSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  slug: z.string().trim().min(2).max(80).optional(),
  description: z.string().max(500).nullable().optional(),
  theme_config: z.record(z.string(), z.unknown()).optional(),
  settings_config: z.record(z.string(), z.unknown()).optional(),
  inactivity_timeout_minutes: z.number().int().min(1).max(10080).optional(),
  questions: z.array(questionSchema).optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const data = await getQuizWithQuestions(id, user.id);
  if (!data) {
    return NextResponse.json({ error: "Quiz não encontrado" }, { status: 404 });
  }

  return NextResponse.json(data);
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  }

  const { data: existing, error: fetchErr } = await supabase
    .from("quizzes")
    .select("id, user_id")
    .eq("id", id)
    .single();

  if (fetchErr || !existing) {
    return NextResponse.json({ error: "Quiz não encontrado" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateQuizSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Payload inválido" },
      { status: 400 }
    );
  }

  const payload = parsed.data;
  const features = await getQuizOwnerFeatures(id);
  const settingsConfigToSave = payload.settings_config && !features.trackingPixels
    ? {
        ...payload.settings_config,
        tracking: { metaPixelId: "", googleAdsConversionId: "", googleAdsConversionLabel: "" },
      }
    : payload.settings_config;
  if (payload.questions) {
    const flowError = validateFlowRoutes(
      payload.questions.map((question) => ({
        id: question.id,
        type: question.type,
        detached: question.appearance_config?.flowDetached === true,
        options: (question.options ?? []).map((option) => ({
          next_question_id: option.next_question_id ?? null,
        })),
      }))
    );
    if (flowError) {
      return NextResponse.json({ error: flowError }, { status: 400 });
    }
  }

  const quizUpdates: Record<string, unknown> = {};

  if (payload.title !== undefined) quizUpdates.title = payload.title;
  if (payload.description !== undefined) quizUpdates.description = payload.description;
  if (payload.slug !== undefined) quizUpdates.slug = slugify(payload.slug);
  if (payload.theme_config !== undefined) quizUpdates.theme_config = payload.theme_config;
  if (payload.settings_config !== undefined) {
    quizUpdates.settings_config = settingsConfigToSave;
    const timeoutFromSettings = settingsConfigToSave?.inactivityTimeoutMinutes;
    if (typeof timeoutFromSettings === "number") {
      quizUpdates.inactivity_timeout_minutes = timeoutFromSettings;
    }
  }
  if (payload.inactivity_timeout_minutes !== undefined) {
    quizUpdates.inactivity_timeout_minutes = payload.inactivity_timeout_minutes;
  }

  if (Object.keys(quizUpdates).length > 0) {
    const { error: updateErr } = await supabase
      .from("quizzes")
      .update(quizUpdates)
      .eq("id", id);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 400 });
    }
  }

  // Sincroniza perguntas e alternativas do rascunho de forma atômica lógica
  if (payload.questions !== undefined) {
    const incomingIds = payload.questions.map((q) => q.id);

    const { data: currentQuestions } = await supabase
      .from("quiz_questions")
      .select("id")
      .eq("quiz_id", id);

    const toDeleteIds = (currentQuestions ?? [])
      .map((q) => q.id)
      .filter((qId) => !incomingIds.includes(qId));

    if (toDeleteIds.length > 0) {
      await supabase
        .from("quiz_questions")
        .delete()
        .eq("quiz_id", id)
        .in("id", toDeleteIds);
    }

    if (payload.questions.length > 0) {
      const questionsUpsert = payload.questions.map((q, index) => ({
        id: q.id,
        quiz_id: id,
        position: index,
        type: q.type,
        title: q.title,
        description: q.description ?? null,
        required: q.required,
        media_url: q.media_url ?? null,
        validation_config: q.validation_config ?? {},
        appearance_config: q.appearance_config ?? {},
        behavior_config: q.behavior_config ?? {},
      }));

      const { error: qUpsertErr } = await supabase
        .from("quiz_questions")
        .upsert(questionsUpsert, { onConflict: "id" });

      if (qUpsertErr) {
        return NextResponse.json({ error: qUpsertErr.message }, { status: 400 });
      }

      // Sincroniza opções por pergunta
      for (const q of payload.questions) {
        const opts = q.options ?? [];
        const incomingOptIds = opts.map((o) => o.id);

        const { data: currentOpts } = await supabase
          .from("quiz_options")
          .select("id")
          .eq("question_id", q.id);

        const optIdsToDelete = (currentOpts ?? [])
          .map((o) => o.id)
          .filter((oId) => !incomingOptIds.includes(oId));

        if (optIdsToDelete.length > 0) {
          await supabase
            .from("quiz_options")
            .delete()
            .eq("question_id", q.id)
            .in("id", optIdsToDelete);
        }

        if (opts.length > 0) {
          const optUpsert = opts.map((o, idx) => ({
            id: o.id,
            question_id: q.id,
            position: idx,
            label: o.label,
            value: o.value || o.label,
            image_url: o.image_url ?? null,
            score: o.score ?? 0,
            next_question_id: o.next_question_id ?? null,
          }));

          const { error: optErr } = await supabase
            .from("quiz_options")
            .upsert(optUpsert, { onConflict: "id" });

          if (optErr) {
            return NextResponse.json({ error: optErr.message }, { status: 400 });
          }
        }
      }
    }
  }

  const updated = await getQuizWithQuestions(id, user.id);
  return NextResponse.json(updated);
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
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
    return NextResponse.json(
      { error: "Não foi possível carregar o quiz." },
      { status: 500 }
    );
  }
  if (!quiz) {
    return NextResponse.json({ error: "Quiz não encontrado" }, { status: 404 });
  }

  const { data: domain, error: domainError } = await supabase
    .from("quiz_domains")
    .select("hostname")
    .eq("quiz_id", id)
    .maybeSingle();
  if (domainError) {
    return NextResponse.json(
      { error: "Não foi possível carregar o domínio cadastrado." },
      { status: 500 }
    );
  }
  if (domain) {
    if (!isVercelDomainsConfigured()) {
      return NextResponse.json(
        {
          error:
            "Configure a integração com a Vercel antes de excluir um quiz com domínio próprio.",
        },
        { status: 503 }
      );
    }

    try {
      const result = await requestVercelDomain("remove", domain.hostname);
      if (!result.ok && result.status !== 404) {
        return NextResponse.json(
          {
            error:
              result.data.error?.message ||
              "Não foi possível remover o domínio próprio deste quiz.",
          },
          { status: 502 }
        );
      }
    } catch (error) {
      console.error("Could not remove custom domain before quiz deletion.", error);
      return NextResponse.json(
        { error: "Não foi possível conectar à Vercel para remover o domínio." },
        { status: 502 }
      );
    }
  }

  const { error } = await supabase
    .from("quizzes")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
