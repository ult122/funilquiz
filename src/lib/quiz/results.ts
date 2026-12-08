import type {
  QuizAnswerValue,
  QuizQuestion,
  QuizReportConfig,
  QuizReportResult,
} from "./types";

export function validateQuizReportConfig(
  reportConfig: QuizReportConfig
): string | null {
  if (!reportConfig.enabled) return null;
  if (!Array.isArray(reportConfig.categories) || reportConfig.categories.length === 0) {
    return "Ative o relatório somente depois de adicionar ao menos uma faixa de pontuação.";
  }
  if (
    reportConfig.categories.some(
      (category) => !category || typeof category !== "object"
    )
  ) {
    return "Cada faixa do relatório precisa ser um objeto válido.";
  }

  const categories = [...reportConfig.categories].sort(
    (left, right) => left.minScore - right.minScore
  );
  const ids = new Set<string>();

  for (let index = 0; index < categories.length; index++) {
    const category = categories[index];
    if (
      !Number.isInteger(category.minScore) ||
      !Number.isInteger(category.maxScore) ||
      category.minScore > category.maxScore
    ) {
      return "Cada faixa do relatório precisa ter limites inteiros válidos.";
    }
    if (
      typeof category.id !== "string" ||
      typeof category.name !== "string" ||
      typeof category.title !== "string" ||
      !category.id ||
      ids.has(category.id) ||
      !category.name.trim() ||
      !category.title.trim()
    ) {
      return "Cada faixa do relatório precisa de um identificador único e um título.";
    }
    ids.add(category.id);

    if (
      index > 0 &&
      category.minScore <= categories[index - 1].maxScore
    ) {
      return "As faixas do relatório não podem se sobrepor.";
    }
  }

  return null;
}

export function calculateQuizReport(
  questions: QuizQuestion[],
  reportConfig: QuizReportConfig,
  answers: Record<string, QuizAnswerValue>
): QuizReportResult | null {
  if (!reportConfig.enabled) return null;

  const score = questions.reduce((total, question) => {
    const answer = answers[question.id];
    if (!answer) return total;

    const optionScore = (answer.selectedOptionIds ?? []).reduce((sum, optionId) => {
      const option = question.options.find((item) => item.id === optionId);
      return sum + (option?.score ?? 0);
    }, 0);

    return total + optionScore + (question.type === "rating" ? answer.rating ?? 0 : 0);
  }, 0);

  const category = reportConfig.categories.find(
    (item) => score >= item.minScore && score <= item.maxScore
  );
  if (!category) return null;

  return {
    score,
    categoryId: category.id,
    categoryName: category.name,
    title: category.title,
    summary: category.summary,
    recommendations: category.recommendations,
  };
}
