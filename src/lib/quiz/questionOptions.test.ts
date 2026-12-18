import { describe, expect, it } from "vitest";
import type { QuizQuestion } from "./types";
import { addQuestionOption, changeQuestionType, removeQuestionOption } from "./questionOptions";

function createQuestion(optionLabels: string[] = ["A", "B", "C", "D"]): QuizQuestion {
  return {
    id: "q-1",
    quiz_id: "quiz-1",
    position: 0,
    type: "single_choice",
    title: "Escolha uma opção",
    description: null,
    required: true,
    media_url: null,
    validation_config: {},
    appearance_config: {
      answerVariableOutputs: {
        "opt-1": "Saída A",
        "opt-2": "Saída B",
      },
    },
    behavior_config: {},
    options: optionLabels.map((label, position) => ({
      id: `opt-${position + 1}`,
      question_id: "q-1",
      position,
      label,
      value: label.toLowerCase(),
      image_url: null,
      score: 0,
      next_question_id: null,
    })),
  };
}

describe("questionOptions helpers", () => {
  it("removes a specific option, re-indexes positions, and cleans answerVariableOutputs", () => {
    const question = createQuestion(["A", "B", "C", "D"]);
    const updated = removeQuestionOption(question, "opt-2");

    expect(updated.options.map((opt) => ({ id: opt.id, label: opt.label, position: opt.position }))).toEqual([
      { id: "opt-1", label: "A", position: 0 },
      { id: "opt-3", label: "C", position: 1 },
      { id: "opt-4", label: "D", position: 2 },
    ]);
    expect(updated.appearance_config.answerVariableOutputs).toEqual({
      "opt-1": "Saída A",
    });
  });

  it("clears answerVariableOutputs when removing the last option that had a custom output", () => {
    const question = createQuestion(["A", "B"]);
    question.appearance_config.answerVariableOutputs = { "opt-2": "Saída B" };

    const updated = removeQuestionOption(question, "opt-2");
    expect(updated.options).toHaveLength(1);
    expect(updated.appearance_config.answerVariableOutputs).toBeUndefined();
  });

  it("keeps at least one option when trying to remove the last remaining option", () => {
    const question = createQuestion(["A"]);
    const updated = removeQuestionOption(question, "opt-1");

    expect(updated).toBe(question);
    expect(updated.options).toHaveLength(1);
  });

  it("appends a new option with sequential position and default label", () => {
    const question = createQuestion(["A", "B"]);
    const updated = addQuestionOption(question);

    expect(updated.options).toHaveLength(3);
    expect(updated.options[2]).toMatchObject({
      question_id: "q-1",
      position: 2,
      label: "Opção 3",
      value: "opcao_3",
    });
  });

  it("seeds two options when switching from text to a choice type with no options", () => {
    const textQuestion: QuizQuestion = {
      ...createQuestion([]),
      type: "short_text",
      options: [],
    };
    const updated = changeQuestionType(textQuestion, "single_choice");

    expect(updated.type).toBe("single_choice");
    expect(updated.options.map((opt) => ({ label: opt.label, position: opt.position }))).toEqual([
      { label: "Opção 1", position: 0 },
      { label: "Opção 2", position: 1 },
    ]);
  });
});
