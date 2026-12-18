import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getQuizWithQuestions } from "@/lib/quiz/queries";
import { generateUniqueSlug } from "@/lib/utils/slug";
import { remapAnswerVariableOutputs } from "@/lib/quiz/answerVariables";

export async function POST(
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

  const source = await getQuizWithQuestions(id, user.id);
  if (!source) {
    return NextResponse.json({ error: "Quiz não encontrado" }, { status: 404 });
  }

  const newTitle = `${source.quiz.title} (Cópia)`;
  const newSlug = generateUniqueSlug(newTitle);
  // Source ownership was verified by getQuizWithQuestions above. Use the
  // server-only client for clone writes, as quiz creation does, so duplication
  // does not depend on a possibly outdated INSERT policy in the hosted DB.
  const admin = createAdminClient();

  const { data: clonedQuiz, error: cloneErr } = await admin
    .from("quizzes")
    .insert({
      user_id: user.id,
      title: newTitle,
      slug: newSlug,
      description: source.quiz.description,
      status: "draft",
      theme_config: source.quiz.theme_config,
      settings_config: source.quiz.settings_config,
      inactivity_timeout_minutes: source.quiz.inactivity_timeout_minutes,
    })
    .select("*")
    .single();

  if (cloneErr || !clonedQuiz) {
    return NextResponse.json(
      { error: cloneErr?.message ?? "Erro ao duplicar quiz" },
      { status: 500 }
    );
  }

  for (const q of source.questions) {
    const optionIdMap = new Map<string, string>();
    const clonedOptionIds = q.options.map((opt) => {
      const nextId = crypto.randomUUID();
      optionIdMap.set(opt.id, nextId);
      return nextId;
    });
    const remappedOutputs = remapAnswerVariableOutputs(
      q.appearance_config?.answerVariableOutputs,
      optionIdMap
    );
    const nextAppearanceConfig = remappedOutputs
      ? { ...q.appearance_config, answerVariableOutputs: remappedOutputs }
      : q.appearance_config;

    const { data: clonedQuestion, error: qErr } = await admin
      .from("quiz_questions")
      .insert({
        quiz_id: clonedQuiz.id,
        position: q.position,
        type: q.type,
        title: q.title,
        description: q.description,
        required: q.required,
        media_url: q.media_url,
        validation_config: q.validation_config,
        appearance_config: nextAppearanceConfig,
        behavior_config: q.behavior_config,
      })
      .select("id")
      .single();

    if (qErr || !clonedQuestion) {
      await admin.from("quizzes").delete().eq("id", clonedQuiz.id).eq("user_id", user.id);
      return NextResponse.json(
        { error: qErr?.message ?? "Erro ao copiar perguntas" },
        { status: 500 }
      );
    }

    if (q.options.length > 0) {
      const clonedOptions = q.options.map((opt, idx) => ({
        id: clonedOptionIds[idx],
        question_id: clonedQuestion.id,
        position: opt.position,
        label: opt.label,
        value: opt.value,
        image_url: opt.image_url,
        score: opt.score,
      }));
      const { error: optionErr } = await admin.from("quiz_options").insert(clonedOptions);
      if (optionErr) {
        await admin.from("quizzes").delete().eq("id", clonedQuiz.id).eq("user_id", user.id);
        return NextResponse.json({ error: optionErr.message }, { status: 500 });
      }
    }
  }

  await admin.from("quiz_history").insert({
    quiz_id: clonedQuiz.id,
    user_id: user.id,
    action: "quiz_duplicated",
    metadata: { sourceQuizId: id },
  });

  return NextResponse.json({ quiz: clonedQuiz }, { status: 201 });
}
