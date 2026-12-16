import "server-only";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { THEME_PRESETS } from "@/lib/quiz/themes";
import { questionTypeSchema } from "@/lib/quiz/validation";
import type { QuizThemeConfig } from "@/lib/quiz/types";

const hexColor = z.string().regex(/^#[\da-f]{6}$/i, "Use uma cor hexadecimal, como #2563eb.");
const themeOverridesSchema = z.object({
  backgroundColor: hexColor.optional(),
  surfaceColor: hexColor.optional(),
  textColor: hexColor.optional(),
  mutedTextColor: hexColor.optional(),
  buttonColor: hexColor.optional(),
  buttonTextColor: hexColor.optional(),
  accentColor: hexColor.optional(),
  borderColor: hexColor.optional(),
  fontFamily: z.enum(["sans", "serif", "mono", "display", "rounded", "humanist", "slab", "condensed", "arial", "verdana", "tahoma", "trebuchet", "palatino", "garamond", "times", "courier", "impact", "comic", "luxury"]).optional(),
  textSize: z.enum(["sm", "md", "lg"]).optional(),
  borderRadius: z.enum(["none", "sm", "md", "lg", "full"]).optional(),
  borderWidth: z.enum(["0", "1", "2"]).optional(),
  spacing: z.enum(["compact", "comfortable", "spacious"]).optional(),
  optionStyle: z.enum(["card", "pill", "minimal", "bordered"]).optional(),
  questionLayout: z.enum(["centered", "left", "split"]).optional(),
  progressStyle: z.enum(["bar", "steps", "percentage", "hidden"]).optional(),
  progressColor: hexColor.optional(),
  coverImageUrl: z.string().url().nullable().optional(),
  logoUrl: z.string().url().nullable().optional(),
}).strict();

const optionSchema = z.object({
  label: z.string().trim().min(1).max(300),
  value: z.string().trim().max(300).optional(),
  imageUrl: z.string().url().nullable().optional(),
  score: z.number().int().min(-100000).max(100000).optional(),
});

const questionSchema = z.object({
  type: questionTypeSchema,
  title: z.string().trim().min(1).max(1000),
  description: z.string().trim().max(5000).nullable().optional(),
  required: z.boolean().default(true),
  mediaUrl: z.string().url().nullable().optional(),
  options: z.array(optionSchema).max(100).default([]),
  mediaPosition: z.enum(["above", "between", "below"]).optional(),
  contentOrder: z.array(z.enum(["image", "title", "description", "answers"])).optional(),
}).strict();

export const breakdownSchema = z.object({
  title: z.string().trim().min(1).max(500),
  titleHtml: z.string().max(10000).optional(),
  titleColor: hexColor.optional(),
  description: z.string().trim().max(5000).optional(),
  descriptionHtml: z.string().max(20000).optional(),
  descriptionColor: hexColor.optional(),
  imageUrl: z.string().url().nullable().optional(),
  buttonText: z.string().trim().min(1).max(120).optional(),
  afterQuestionIndex: z.number().int().min(0).max(99).nullable().optional(),
  showLoadingIndicator: z.boolean().optional(),
  showProgressBar: z.boolean().optional(),
  loadingDurationSeconds: z.number().min(0).max(120).optional(),
  loadingIndicatorStyle: z.enum(["linear", "circular"]).optional(),
  imagePosition: z.enum(["above", "below"]).optional(),
  hidePrimaryMedia: z.boolean().optional(),
  contentOrder: z.array(z.enum(["image", "title", "description"])).optional(),
}).strict();

export const applyQuizDesignSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  themePresetId: z.string().max(80).optional(),
  themeOverrides: themeOverridesSchema.optional(),
  welcome: z.object({
    title: z.string().trim().max(500).optional(),
    description: z.string().trim().max(3000).optional(),
    buttonText: z.string().trim().max(120).optional(),
    imageUrl: z.string().url().nullable().optional(),
  }).strict().optional(),
  breakdowns: z.array(breakdownSchema).max(50).optional(),
  questions: z.array(questionSchema).min(1).max(100),
}).strict();

export type ApplyQuizDesignInput = z.infer<typeof applyQuizDesignSchema>;

export async function getOwnedDraftQuiz(quizId: string, userId: string) {
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("quizzes").select("id, title, description, status, theme_config, settings_config")
    .eq("id", quizId).eq("user_id", userId).eq("status", "draft").maybeSingle();
  if (error) throw new Error("Não foi possível carregar o rascunho do quiz.");
  if (!data) throw new Error("O rascunho não existe ou não pertence à conta conectada.");
  return data;
}

export function getQuizDesignOptions() {
  return {
    themes: THEME_PRESETS.map(({ id, name, description, theme }) => ({ id, name, description, questionLayout: theme.questionLayout, optionStyle: theme.optionStyle, spacing: theme.spacing, borderRadius: theme.borderRadius })),
    allowedQuestionTypes: [
      "single_choice", "multiple_choice", "short_text", "long_text", "name", "email", "phone", "number", "date", "rating", "image_question", "image_choice",
    ],
    supportedIntermediateBlocks: ["breakdown"],
    breakdownInstructions: "You can create intermediate Breaking Down screens in the breakdowns array. Each screen accepts a title, text, image, and a position after a question by zero-based index. Omit afterQuestionIndex to place it after the last question; use null to show it at the beginning.",
    questionLayouts: ["centered", "left", "split"],
    optionStyles: ["card", "pill", "minimal", "bordered"],
    instructions: "Use as perguntas e imagens fornecidas pela pessoa. Escolha um tema e layout que combinem com o conteúdo. Salve apenas o rascunho; a publicação é feita pela pessoa no editor.",
  };
}

export async function applyQuizDesign(quizId: string, userId: string, input: ApplyQuizDesignInput) {
  const quiz = await getOwnedDraftQuiz(quizId, userId);
  const selectedPreset = input.themePresetId ? THEME_PRESETS.find(({ id }) => id === input.themePresetId) : null;
  if (input.themePresetId && !selectedPreset) throw new Error("O tema escolhido não existe. Consulte get_quiz_design_options e tente novamente.");
  const theme = {
    ...(selectedPreset?.theme ?? quiz.theme_config),
    ...(input.themeOverrides ?? {}),
    ...(selectedPreset ? { presetId: selectedPreset.id } : {}),
  } as QuizThemeConfig;

  const settings = quiz.settings_config as Record<string, unknown>;
  const currentWelcome = (settings.welcome && typeof settings.welcome === "object" ? settings.welcome : {}) as Record<string, unknown>;
  const welcome = { ...currentWelcome, ...(input.welcome ?? {}) };
  const questionIds = input.questions.map(() => crypto.randomUUID());
  const breakdowns = input.breakdowns?.map((breakdown) => {
    const questionIndex = breakdown.afterQuestionIndex === undefined
      ? input.questions.length - 1
      : breakdown.afterQuestionIndex;
    if (questionIndex !== null && questionIndex >= questionIds.length) {
      throw new Error(`Breaking Down screen \"${breakdown.title}\" points to a question that does not exist.`);
    }
    return {
      id: crypto.randomUUID(),
      title: breakdown.title,
      ...(breakdown.titleHtml ? { titleHtml: breakdown.titleHtml } : {}),
      ...(breakdown.titleColor ? { titleColor: breakdown.titleColor } : {}),
      description: breakdown.description ?? "",
      ...(breakdown.descriptionHtml ? { descriptionHtml: breakdown.descriptionHtml } : {}),
      ...(breakdown.descriptionColor ? { descriptionColor: breakdown.descriptionColor } : {}),
      imageUrl: breakdown.imageUrl ?? null,
      buttonText: breakdown.buttonText ?? "Continuar",
      afterQuestionId: questionIndex === null ? null : questionIds[questionIndex],
      ...(breakdown.showLoadingIndicator !== undefined ? { showLoadingIndicator: breakdown.showLoadingIndicator } : {}),
      ...(breakdown.showProgressBar !== undefined ? { showProgressBar: breakdown.showProgressBar } : {}),
      ...(breakdown.loadingDurationSeconds !== undefined ? { loadingDurationSeconds: breakdown.loadingDurationSeconds } : {}),
      ...(breakdown.loadingIndicatorStyle ? { loadingIndicatorStyle: breakdown.loadingIndicatorStyle } : {}),
      ...(breakdown.imagePosition ? { imagePosition: breakdown.imagePosition } : {}),
      ...(breakdown.hidePrimaryMedia !== undefined ? { hidePrimaryMedia: breakdown.hidePrimaryMedia } : {}),
      ...(breakdown.contentOrder ? { contentOrder: breakdown.contentOrder } : {}),
    };
  });
  const questions = input.questions.map((question, questionIndex) => {
    const hasOptions = ["single_choice", "multiple_choice", "image_choice", "image_question"].includes(question.type);
    if (hasOptions && question.options.length < 2) throw new Error(`A pergunta "${question.title}" precisa ter pelo menos duas alternativas.`);
    return {
      id: questionIds[questionIndex],
      type: question.type,
      title: question.title,
      description: question.description ?? null,
      required: question.required,
      media_url: question.mediaUrl ?? null,
      validation_config: {},
      appearance_config: {
        ...(question.mediaPosition ? { mediaPosition: question.mediaPosition } : {}),
        ...(question.contentOrder ? { contentOrder: question.contentOrder } : {}),
      },
      behavior_config: {},
      options: question.options.map((option) => ({
        label: option.label,
        value: option.value || option.label,
        image_url: option.imageUrl ?? null,
        score: option.score ?? 0,
      })),
    };
  });

  const supabase = createAdminClient();
  const { error } = await supabase.rpc("mcp_apply_quiz_design", {
    p_quiz_id: quizId,
    p_user_id: userId,
    p_title: input.title ?? quiz.title,
    p_description: input.description === undefined ? quiz.description : input.description,
    p_theme_config: theme,
    p_settings_config: { ...settings, welcome, ...(breakdowns ? { breakdowns } : {}) },
    p_questions: questions,
  });
  if (error) throw new Error(error.message.includes("not found") ? "O rascunho não existe ou não pertence à conta conectada." : "Não foi possível salvar o design do quiz.");
  return { quizId, title: input.title ?? quiz.title, questionCount: questions.length, status: "draft" as const };
}

export async function createBreakdownScreen(quizId: string, userId: string, input: z.infer<typeof breakdownSchema>) {
  const quiz = await getOwnedDraftQuiz(quizId, userId);
  const admin = createAdminClient();
  const { data: questions, error: questionsError } = await admin
    .from("quiz_questions")
    .select("id, position")
    .eq("quiz_id", quizId)
    .order("position", { ascending: true });
  if (questionsError) throw new Error("Could not load quiz questions to position the Breaking Down screen.");

  const questionIndex = input.afterQuestionIndex === undefined
    ? (questions?.length ?? 0) - 1
    : input.afterQuestionIndex;
  if (questionIndex !== null && questionIndex >= (questions?.length ?? 0)) {
    throw new Error("afterQuestionIndex must point to an existing question, or be null to place the screen at the beginning.");
  }
  const screen = {
    id: crypto.randomUUID(),
    title: input.title,
    ...(input.titleHtml ? { titleHtml: input.titleHtml } : {}),
    ...(input.titleColor ? { titleColor: input.titleColor } : {}),
    description: input.description ?? "",
    ...(input.descriptionHtml ? { descriptionHtml: input.descriptionHtml } : {}),
    ...(input.descriptionColor ? { descriptionColor: input.descriptionColor } : {}),
    imageUrl: input.imageUrl ?? null,
    buttonText: input.buttonText ?? "Continuar",
    afterQuestionId: questionIndex === null || questionIndex < 0 ? null : questions?.[questionIndex]?.id ?? null,
    ...(input.showLoadingIndicator !== undefined ? { showLoadingIndicator: input.showLoadingIndicator } : {}),
    ...(input.showProgressBar !== undefined ? { showProgressBar: input.showProgressBar } : {}),
    ...(input.loadingDurationSeconds !== undefined ? { loadingDurationSeconds: input.loadingDurationSeconds } : {}),
    ...(input.loadingIndicatorStyle ? { loadingIndicatorStyle: input.loadingIndicatorStyle } : {}),
    ...(input.imagePosition ? { imagePosition: input.imagePosition } : {}),
    ...(input.hidePrimaryMedia !== undefined ? { hidePrimaryMedia: input.hidePrimaryMedia } : {}),
    ...(input.contentOrder ? { contentOrder: input.contentOrder } : {}),
  };
  const settings = quiz.settings_config as Record<string, unknown>;
  const currentBreakdowns = Array.isArray(settings.breakdowns) ? settings.breakdowns : [];
  const { data, error } = await admin.from("quizzes")
    .update({ settings_config: { ...settings, breakdowns: [...currentBreakdowns, screen] } })
    .eq("id", quizId)
    .eq("user_id", userId)
    .eq("status", "draft")
    .select("id")
    .maybeSingle();
  if (error || !data) throw new Error("Could not save the Breaking Down screen to this draft.");
  return { quizId, breakdownId: screen.id, title: screen.title, afterQuestionIndex: questionIndex === null || questionIndex < 0 ? null : questionIndex, status: "draft" as const };
}
