import { QUESTION_TYPE_META, type QuestionType, type QuizOption, type QuizQuestion } from "./types";

function buildDefaultOption(questionId: string, position: number): QuizOption {
  const index = position + 1;
  return {
    id: crypto.randomUUID(),
    question_id: questionId,
    position,
    label: `Opção ${index}`,
    value: `opcao_${index}`,
    image_url: null,
    score: 0,
    next_question_id: null,
  };
}

/** Appends a new default option to a choice question. */
export function addQuestionOption(question: QuizQuestion): QuizQuestion {
  return {
    ...question,
    options: [...question.options, buildDefaultOption(question.id, question.options.length)],
  };
}

/** Removes an option by ID, re-indexing positions and pruning custom variable outputs. Keeps at least 1 option. */
export function removeQuestionOption(question: QuizQuestion, optionId: string): QuizQuestion {
  if (question.options.length <= 1) return question;
  if (!question.options.some((option) => option.id === optionId)) return question;

  let nextOutputs = question.appearance_config.answerVariableOutputs;
  if (nextOutputs && optionId in nextOutputs) {
    const copy = { ...nextOutputs };
    delete copy[optionId];
    nextOutputs = Object.keys(copy).length > 0 ? copy : undefined;
  }

  return {
    ...question,
    appearance_config: {
      ...question.appearance_config,
      answerVariableOutputs: nextOutputs,
    },
    options: question.options
      .filter((option) => option.id !== optionId)
      .map((option, position) => ({ ...option, position })),
  };
}

/** Updates a question's type and seeds default options when switching to an option-based type with none. */
export function changeQuestionType(question: QuizQuestion, nextType: QuestionType): QuizQuestion {
  const nextMeta = QUESTION_TYPE_META[nextType];
  const nextOptions =
    nextMeta.hasOptions && question.options.length === 0
      ? [buildDefaultOption(question.id, 0), buildDefaultOption(question.id, 1)]
      : question.options;

  return {
    ...question,
    type: nextType,
    options: nextOptions,
  };
}
