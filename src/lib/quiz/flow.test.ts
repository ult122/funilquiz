import { describe, expect, it } from "vitest";
import type { QuizQuestion } from "./types";
import {
  buildQuestionPath,
  getNextQuestionId,
  validateFlowRoutes,
  wouldCreateFlowCycle,
} from "./flow";
import {
  calculateQuizReport,
  validateQuizReportConfig,
} from "./results";

function question(
  id: string,
  options: QuizQuestion["options"] = [],
  type: QuizQuestion["type"] = "single_choice"
): QuizQuestion {
  return {
    id,
    quiz_id: "quiz",
    position: 0,
    type,
    title: id,
    description: null,
    required: true,
    media_url: null,
    validation_config: {},
    appearance_config: {},
    behavior_config: {},
    options,
  };
}

describe("quiz branching", () => {
  const questions = [
    question("q1", [
      {
        id: "yes",
        question_id: "q1",
        position: 0,
        label: "Sim",
        value: "yes",
        image_url: null,
        score: 2,
        next_question_id: "q3",
      },
    ]),
    question("q2"),
    question("q3"),
  ];

  it("uses the selected option destination and defaults to the next question", () => {
    expect(
      getNextQuestionId(questions, "q1", { selectedOptionIds: ["yes"] })
    ).toBe("q3");
    expect(getNextQuestionId(questions, "q1", { selectedOptionIds: [] })).toBe(
      "q2"
    );
  });

  it("rebuilds the visited path from saved answers", () => {
    expect(
      buildQuestionPath(questions, {
        q1: { selectedOptionIds: ["yes"] },
      })
    ).toEqual(["q1", "q3"]);
  });

  it("keeps new floating questions out of the default sequence until routed", () => {
    const floatingQuestion = {
      ...question("q3", [
        {
          id: "continue",
          question_id: "q3",
          position: 0,
          label: "Continuar",
          value: "continue",
          image_url: null,
          score: 0,
          next_question_id: "q4",
        },
      ]),
      appearance_config: { flowDetached: true },
    };
    const detachedFlow = [
      question("q1", [
        {
          id: "yes",
          question_id: "q1",
          position: 0,
          label: "Sim",
          value: "yes",
          image_url: null,
          score: 0,
          next_question_id: "q3",
        },
      ]),
      question("q2"),
      floatingQuestion,
      question("q4"),
    ];

    expect(getNextQuestionId(detachedFlow, "q1")).toBe("q2");
    expect(getNextQuestionId(detachedFlow, "q2")).toBe("q4");
    expect(getNextQuestionId(detachedFlow, "q3")).toBeNull();
    expect(
      getNextQuestionId(detachedFlow, "q1", {
        selectedOptionIds: ["yes"],
      })
    ).toBe("q3");
    expect(
      getNextQuestionId(detachedFlow, "q3", {
        selectedOptionIds: ["continue"],
      })
    ).toBe("q4");
    expect(
      buildQuestionPath(detachedFlow, {
        q1: { selectedOptionIds: ["yes"] },
        q3: { selectedOptionIds: ["continue"] },
      })
    ).toEqual(["q1", "q3", "q4"]);
    expect(validateFlowRoutes(detachedFlow)).toBeNull();
  });

  it("rejects self-links and links that would create a cycle", () => {
    expect(wouldCreateFlowCycle(questions, "q3", "q1")).toBe(true);
    expect(wouldCreateFlowCycle(questions, "q1", "q1")).toBe(true);
    expect(wouldCreateFlowCycle(questions, "q1", "q3")).toBe(false);
  });

  it("detects cycles that include the default sequential route", () => {
    const cyclicQuestions = [
      question("q1"),
      question("q2", [
        {
          id: "back",
          question_id: "q2",
          position: 0,
          label: "Voltar",
          value: "back",
          image_url: null,
          score: 0,
          next_question_id: "q1",
        },
      ]),
    ];

    expect(validateFlowRoutes(cyclicQuestions)).toContain("ciclo");
  });
});

describe("quiz result reports", () => {
  it("sums selected option scores and chooses the matching category", () => {
    const questions = [
      question("q1", [
        {
          id: "a",
          question_id: "q1",
          position: 0,
          label: "A",
          value: "a",
          image_url: null,
          score: 3,
          next_question_id: null,
        },
      ]),
    ];
    const report = calculateQuizReport(
      questions,
      {
        enabled: true,
        categories: [
          {
            id: "low",
            name: "Baixo",
            minScore: 0,
            maxScore: 2,
            title: "Resultado baixo",
            summary: "Resumo baixo",
            recommendations: "Recomendação baixa",
          },
          {
            id: "high",
            name: "Alto",
            minScore: 3,
            maxScore: 5,
            title: "Resultado alto",
            summary: "Resumo alto",
            recommendations: "Recomendação alta",
          },
        ],
      },
      { q1: { selectedOptionIds: ["a"] } }
    );

    expect(report?.categoryId).toBe("high");
    expect(report?.score).toBe(3);
  });

  it("adds scores from multiple answered questions", () => {
    const questions = [
      question("q1", [
        {
          id: "a",
          question_id: "q1",
          position: 0,
          label: "A",
          value: "a",
          image_url: null,
          score: 2,
          next_question_id: null,
        },
      ]),
      question("q2", [
        {
          id: "b",
          question_id: "q2",
          position: 0,
          label: "B",
          value: "b",
          image_url: null,
          score: 3,
          next_question_id: null,
        },
      ]),
    ];
    const report = calculateQuizReport(
      questions,
      {
        enabled: true,
        categories: [
          {
            id: "total",
            name: "Total",
            minScore: 5,
            maxScore: 5,
            title: "Resultado",
            summary: "",
            recommendations: "",
          },
        ],
      },
      {
        q1: { selectedOptionIds: ["a"] },
        q2: { selectedOptionIds: ["b"] },
      }
    );

    expect(report?.score).toBe(5);
    expect(report?.categoryId).toBe("total");
  });

  it("rejects overlapping or invalid score ranges before publication", () => {
    expect(
      validateQuizReportConfig({
        enabled: true,
        categories: [
          {
            id: "a",
            name: "A",
            minScore: 0,
            maxScore: 5,
            title: "A",
            summary: "",
            recommendations: "",
          },
          {
            id: "b",
            name: "B",
            minScore: 5,
            maxScore: 10,
            title: "B",
            summary: "",
            recommendations: "",
          },
        ],
      })
    ).toContain("sobrepor");
  });
});
