import { describe, it, expect } from "vitest";
import { formatAnswerText, validateQuestionAnswer } from "./validation";
import type { QuizQuestion } from "./types";

function makeQuestion(
  partial: Partial<QuizQuestion> & Pick<QuizQuestion, "type">
): QuizQuestion {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    quiz_id: "00000000-0000-0000-0000-000000000002",
    position: 0,
    title: "Pergunta teste",
    description: null,
    required: true,
    media_url: null,
    validation_config: {},
    appearance_config: {},
    behavior_config: {},
    options: [
      {
        id: "opt-1",
        question_id: "00000000-0000-0000-0000-000000000001",
        position: 0,
        label: "Opção A",
        value: "a",
        image_url: null,
        score: 1,
        next_question_id: null,
      },
      {
        id: "opt-2",
        question_id: "00000000-0000-0000-0000-000000000001",
        position: 1,
        label: "Opção B",
        value: "b",
        image_url: null,
        score: 2,
        next_question_id: null,
      },
    ],
    ...partial,
  };
}

describe("validateQuestionAnswer", () => {
  it("valida escolha única, imagem e alternativas ilustradas obrigatórias", () => {
    for (const type of ["single_choice", "image_question", "image_choice"] as const) {
      const q = makeQuestion({ type });
      expect(validateQuestionAnswer(q, undefined).valid).toBe(false);
      expect(
        validateQuestionAnswer(q, { selectedOptionIds: ["opt-1"] }).valid
      ).toBe(true);
    }
  });

  it("valida múltipla escolha com mínimo e máximo de seleções", () => {
    const q = makeQuestion({
      type: "multiple_choice",
      validation_config: { minSelections: 2, maxSelections: 2 },
    });
    expect(validateQuestionAnswer(q, { selectedOptionIds: ["opt-1"] }).valid).toBe(
      false
    );
    expect(
      validateQuestionAnswer(q, { selectedOptionIds: ["opt-1", "opt-2"] }).valid
    ).toBe(true);
  });

  it("valida e-mail, telefone e nome corretamente", () => {
    const emailQ = makeQuestion({ type: "email" });
    expect(validateQuestionAnswer(emailQ, { text: "invalido" }).valid).toBe(false);
    expect(
      validateQuestionAnswer(emailQ, { text: "lead@empresa.com" }).valid
    ).toBe(true);

    const phoneQ = makeQuestion({ type: "phone" });
    expect(validateQuestionAnswer(phoneQ, { text: "123" }).valid).toBe(false);
    expect(validateQuestionAnswer(phoneQ, { text: "(11) 99999-8888" }).valid).toBe(
      true
    );

    const nameQ = makeQuestion({ type: "name" });
    expect(validateQuestionAnswer(nameQ, { text: "A" }).valid).toBe(false);
    expect(validateQuestionAnswer(nameQ, { text: "Ana Paula" }).valid).toBe(true);
  });

  it("permite perguntas opcionais em branco", () => {
    const q = makeQuestion({ type: "long_text", required: false });
    expect(validateQuestionAnswer(q, { text: "" }).valid).toBe(true);
  });

  it("valida número dentro da faixa configurada e escala de avaliação", () => {
    const numQ = makeQuestion({
      type: "number",
      validation_config: { min: 10, max: 100 },
    });
    expect(validateQuestionAnswer(numQ, { number: 5 }).valid).toBe(false);
    expect(validateQuestionAnswer(numQ, { number: 50 }).valid).toBe(true);

    const rateQ = makeQuestion({
      type: "rating",
      validation_config: { ratingMax: 5 },
    });
    expect(validateQuestionAnswer(rateQ, { rating: 6 }).valid).toBe(false);
    expect(validateQuestionAnswer(rateQ, { rating: 5 }).valid).toBe(true);
  });

  it("valida data corretamente", () => {
    const dateQ = makeQuestion({ type: "date" });
    expect(validateQuestionAnswer(dateQ, { date: "" }).valid).toBe(false);
    expect(validateQuestionAnswer(dateQ, { date: "2026-12-07" }).valid).toBe(
      true
    );
  });
});

describe("formatAnswerText", () => {
  it("formata rótulos de opções selecionadas e texto", () => {
    const q = makeQuestion({ type: "multiple_choice" });
    expect(
      formatAnswerText(q, { selectedOptionIds: ["opt-1", "opt-2"] })
    ).toBe("Opção A, Opção B");
  });
});
