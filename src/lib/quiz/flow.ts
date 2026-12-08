import type { QuizAnswerValue, QuizQuestion } from "./types";

type FlowValidationQuestion = {
  id: string;
  type?: string;
  detached?: boolean;
  appearance_config?: { flowDetached?: boolean };
  options: Array<{ next_question_id?: string | null }>;
};

function isDetachedQuestion(question: FlowValidationQuestion): boolean {
  return question.detached ?? question.appearance_config?.flowDetached ?? false;
}

export function getNextQuestionId(
  questions: QuizQuestion[],
  questionId: string,
  answer?: QuizAnswerValue
): string | null {
  const questionIndex = questions.findIndex((question) => question.id === questionId);
  if (questionIndex < 0) return null;

  const question = questions[questionIndex];
  if (question.type !== "multiple_choice") {
    const selectedOptionIds = answer?.selectedOptionIds ?? [];
    const routedOption = question.options.find(
      (option) =>
        selectedOptionIds.includes(option.id) && option.next_question_id
    );
    if (
      routedOption?.next_question_id &&
      questions.some((item) => item.id === routedOption.next_question_id)
    ) {
      return routedOption.next_question_id;
    }
  }

  if (question.appearance_config.flowDetached) return null;
  return (
    questions
      .slice(questionIndex + 1)
      .find((item) => !item.appearance_config.flowDetached)?.id ?? null
  );
}

export function wouldCreateFlowCycle(
  questions: FlowValidationQuestion[],
  sourceQuestionId: string,
  targetQuestionId: string
): boolean {
  if (sourceQuestionId === targetQuestionId) return true;

  const visited = new Set<string>();
  const pending = [targetQuestionId];
  const questionIndex = new Map(
    questions.map((question, index) => [question.id, index])
  );
  while (pending.length > 0) {
    const currentId = pending.pop();
    if (!currentId || visited.has(currentId)) continue;
    if (currentId === sourceQuestionId) return true;
    visited.add(currentId);

    const currentQuestion = questions.find((question) => question.id === currentId);
    const currentIndex = questionIndex.get(currentId) ?? -1;
    const nextQuestionId =
      !currentQuestion || isDetachedQuestion(currentQuestion)
      ? undefined
      : questions
          .slice(currentIndex + 1)
          .find((question) => !isDetachedQuestion(question))?.id;
    for (const option of currentQuestion?.options ?? []) {
      pending.push(option.next_question_id ?? nextQuestionId ?? "");
    }
    if (currentQuestion?.options.length === 0 && nextQuestionId) {
      pending.push(nextQuestionId);
    }
  }

  return false;
}

export function validateFlowRoutes(
  questions: FlowValidationQuestion[]
): string | null {
  if (questions[0] && isDetachedQuestion(questions[0])) {
    return "A primeira pergunta não pode ficar flutuante porque é o início do quiz.";
  }

  const questionIds = new Set(questions.map((question) => question.id));

  for (const question of questions) {
    for (const option of question.options) {
      const targetId = option.next_question_id;
      if (!targetId) continue;
      if (!questionIds.has(targetId)) {
        return "Uma alternativa aponta para uma pergunta que não existe neste quiz.";
      }
      if (question.type === "multiple_choice") {
        return "Perguntas de múltipla seleção não podem ter ramificações por alternativa.";
      }
      if (wouldCreateFlowCycle(questions, question.id, targetId)) {
        return "O fluxo contém um ciclo. Redirecione a alternativa para uma pergunta posterior.";
      }
    }
  }

  return null;
}

export function buildQuestionPath(
  questions: QuizQuestion[],
  answers: Record<string, QuizAnswerValue>
): string[] {
  const path: string[] = [];
  const visited = new Set<string>();
  let questionId =
    questions.find((question) => !question.appearance_config.flowDetached)?.id ??
    null;

  while (questionId && !visited.has(questionId)) {
    path.push(questionId);
    visited.add(questionId);
    const nextQuestionId = getNextQuestionId(
      questions,
      questionId,
      answers[questionId]
    );
    if (!nextQuestionId) break;
    questionId = nextQuestionId;
  }

  return path;
}
