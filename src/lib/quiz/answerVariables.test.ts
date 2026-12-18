import { describe, expect, it } from "vitest";
import {
  buildAnswerVariables,
  interpolateAnswerVariables,
  interpolateAnswerVariablesInHtml,
  remapAnswerVariableOutputs,
  resolveAnswerVariableText,
} from "./answerVariables";
import { formatAnswerText } from "./validation";
import type { QuizQuestion } from "./types";

function makeChoiceQuestion(
  overrides: Partial<QuizQuestion> = {}
): QuizQuestion {
  return {
    id: "q-1",
    quiz_id: "quiz-1",
    position: 0,
    type: "single_choice",
    title: "Qual seu objetivo?",
    description: null,
    required: true,
    media_url: null,
    validation_config: {},
    appearance_config: {},
    behavior_config: {},
    options: [
      {
        id: "opt-a",
        question_id: "q-1",
        position: 0,
        label: "quero subir de elo",
        value: "quero_subir_de_elo",
        image_url: null,
        score: 0,
        next_question_id: null,
      },
      {
        id: "opt-b",
        question_id: "q-1",
        position: 1,
        label: "quero melhorar meu farm",
        value: "quero_melhorar_meu_farm",
        image_url: null,
        score: 0,
        next_question_id: null,
      },
    ],
    ...overrides,
  };
}

describe("answerVariables", () => {
  it("usa o rótulo original da opção quando saída personalizada está desativada", () => {
    const q = makeChoiceQuestion({
      appearance_config: {
        answerVariable: "elo",
        answerVariableCustomOutputsEnabled: false,
        answerVariableOutputs: {
          "opt-a": "vi que você quer subir de elo",
        },
      },
    });

    const vars = buildAnswerVariables([q], {
      "q-1": { selectedOptionIds: ["opt-a"] },
    });

    expect(vars.elo).toBe("quero subir de elo");
  });

  it("usa falas de saída personalizadas por alternativa ao chamar a variável, mantendo a resposta real intacta", () => {
    const q = makeChoiceQuestion({
      appearance_config: {
        answerVariable: "elo",
        answerVariableCustomOutputsEnabled: true,
        answerVariableOutputs: {
          "opt-a": "vi que você quer subir de elo",
          "opt-b": "entendi que você quer focar no farm",
        },
      },
    });

    const answerA = { selectedOptionIds: ["opt-a"] };
    const varsA = buildAnswerVariables([q], { "q-1": answerA });
    expect(varsA.elo).toBe("vi que você quer subir de elo");
    expect(formatAnswerText(q, answerA)).toBe("quero subir de elo");
    expect(interpolateAnswerVariables("Olá, {{elo}}!", varsA)).toBe(
      "Olá, vi que você quer subir de elo!"
    );

    const answerB = { selectedOptionIds: ["opt-b"] };
    const varsB = buildAnswerVariables([q], { "q-1": answerB });
    expect(varsB.elo).toBe("entendi que você quer focar no farm");
    expect(formatAnswerText(q, answerB)).toBe("quero melhorar meu farm");
    expect(interpolateAnswerVariables("Olá, {{elo}}!", varsB)).toBe(
      "Olá, entendi que você quer focar no farm!"
    );
  });

  it("faz fallback para o rótulo da opção quando o texto personalizado daquela opção está vazio", () => {
    const q = makeChoiceQuestion({
      appearance_config: {
        answerVariable: "elo",
        answerVariableCustomOutputsEnabled: true,
        answerVariableOutputs: {
          "opt-a": "vi que você quer subir de elo",
          "opt-b": "   ",
        },
      },
    });

    expect(
      resolveAnswerVariableText(q, { selectedOptionIds: ["opt-b"] })
    ).toBe("quero melhorar meu farm");
  });

  it("combina múltiplas saídas personalizadas em perguntas de múltipla escolha", () => {
    const q = makeChoiceQuestion({
      type: "multiple_choice",
      appearance_config: {
        answerVariable: "objetivos",
        answerVariableCustomOutputsEnabled: true,
        answerVariableOutputs: {
          "opt-a": "subir de elo",
          "opt-b": "melhorar o farm",
        },
      },
    });

    const vars = buildAnswerVariables([q], {
      "q-1": { selectedOptionIds: ["opt-a", "opt-b"] },
    });

    expect(vars.objetivos).toBe("subir de elo, melhorar o farm");
  });

  it("escapa HTML ao interpolar saídas personalizadas em textos ricos", () => {
    const q = makeChoiceQuestion({
      appearance_config: {
        answerVariable: "elo",
        answerVariableCustomOutputsEnabled: true,
        answerVariableOutputs: {
          "opt-a": 'foco <total> & "consistência"',
        },
      },
    });

    const vars = buildAnswerVariables([q], {
      "q-1": { selectedOptionIds: ["opt-a"] },
    });

    expect(interpolateAnswerVariablesInHtml("<p>{{elo}}</p>", vars)).toBe(
      "<p>foco &lt;total&gt; &amp; &quot;consistência&quot;</p>"
    );
  });

  it("remapeia os IDs das opções ao duplicar perguntas", () => {
    const remapped = remapAnswerVariableOutputs(
      { "opt-a": "texto A", "opt-b": "texto B" },
      new Map([
        ["opt-a", "new-a"],
        ["opt-b", "new-b"],
      ])
    );

    expect(remapped).toEqual({ "new-a": "texto A", "new-b": "texto B" });
  });
});
