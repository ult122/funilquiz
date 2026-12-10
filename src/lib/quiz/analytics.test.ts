import { describe, expect, it } from "vitest";
import {
  buildQuizAnalytics,
  buildQuizAnalyticsOverview,
  type QuizAnalyticsVersion,
} from "./analytics";

const version: QuizAnalyticsVersion = {
  id: "version-1",
  versionNumber: 1,
  questions: [
    {
      id: "gender",
      title: "Qual é seu gênero?",
      type: "single_choice",
      position: 0,
      options: [
        { id: "woman", label: "Mulher" },
        { id: "man", label: "Homem" },
      ],
    },
    {
      id: "goal",
      title: "Qual seu objetivo?",
      type: "single_choice",
      position: 1,
      options: [
        { id: "sales", label: "Vender mais" },
        { id: "brand", label: "Fortalecer a marca" },
      ],
    },
  ],
};

describe("quiz dashboard analytics", () => {
  it("counts abandonments at their current question and builds response filters", () => {
    const result = buildQuizAnalytics(
      [
        {
          version_id: version.id,
          status: "abandoned",
          current_question_id: "goal",
          answers: [
            {
              question_id: "gender",
              answer_value: { selectedOptionIds: ["woman"], selectedLabels: ["Mulher"] },
            },
          ],
        },
        {
          version_id: version.id,
          status: "abandoned",
          current_question_id: "gender",
          answers: [],
        },
        {
          version_id: version.id,
          status: "completed",
          current_question_id: null,
          answers: [
            {
              question_id: "gender",
              answer_value: { selectedOptionIds: ["man"], selectedLabels: ["Homem"] },
            },
          ],
        },
        {
          version_id: version.id,
          status: "in_progress",
          current_question_id: "goal",
          answers: [],
        },
      ],
      [version]
    );

    expect(result.totalSessions).toBe(4);
    expect(result.completedSessions).toBe(1);
    expect(result.abandonedSessions).toBe(2);
    expect(result.activeSessions).toBe(1);
    expect(result.abandonedBeforeFirstQuestion).toBe(0);
    expect(
      result.abandonmentsByQuestion.find((question) => question.questionId === "goal")
        ?.count
    ).toBe(1);
    expect(
      result.filterQuestions.find((question) => question.questionId === "gender")
        ?.answers
    ).toEqual([
      { value: "Homem", count: 1 },
      { value: "Mulher", count: 1 },
    ]);
  });

  it("recalculates funnel metrics for a selected demographic answer", () => {
    const result = buildQuizAnalytics(
      [
        {
          version_id: version.id,
          status: "abandoned",
          current_question_id: "goal",
          answers: [
            {
              question_id: "gender",
              answer_value: { selectedLabels: ["Mulher"] },
            },
          ],
        },
        {
          version_id: version.id,
          status: "completed",
          current_question_id: null,
          answers: [
            {
              question_id: "gender",
              answer_value: { selectedLabels: ["Homem"] },
            },
          ],
        },
      ],
      [version],
      { questionId: "gender", answer: "Mulher" }
    );

    expect(result.totalSessions).toBe(1);
    expect(result.abandonedSessions).toBe(1);
    expect(result.completedSessions).toBe(0);
    expect(result.completionRate).toBe(0);
    expect(
      result.abandonmentsByQuestion.find((question) => question.questionId === "goal")
        ?.count
    ).toBe(1);
  });

  it("counts abandoned sessions that never reached a question", () => {
    const result = buildQuizAnalytics(
      [
        {
          version_id: version.id,
          status: "abandoned",
          current_question_id: null,
          answers: [],
        },
      ],
      [version]
    );

    expect(result.abandonedBeforeFirstQuestion).toBe(1);
    expect(result.abandonmentsByQuestion.every((question) => question.count === 0)).toBe(
      true
    );
  });

  it("aggregates sessions across quizzes while keeping per-quiz totals", () => {
    const overview = buildQuizAnalyticsOverview(
      [
        { quizId: "quiz-1", title: "Quiz A" },
        { quizId: "quiz-2", title: "Quiz B" },
      ],
      [
        { quiz_id: "quiz-1", status: "completed" },
        { quiz_id: "quiz-1", status: "abandoned" },
        { quiz_id: "quiz-2", status: "in_progress" },
      ]
    );

    expect(overview.analytics).toMatchObject({
      totalSessions: 3,
      completedSessions: 1,
      abandonedSessions: 1,
      activeSessions: 1,
      completionRate: 33.3,
      abandonmentRate: 33.3,
    });
    expect(overview.quizzes[0]).toMatchObject({
      quizId: "quiz-1",
      totalSessions: 2,
      completionRate: 50,
      abandonmentRate: 50,
    });
  });

  it("includes image questions in answer segmentation and distribution", () => {
    const imageQuestionVersion: QuizAnalyticsVersion = {
      id: "image-version",
      versionNumber: 1,
      questions: [
        {
          id: "route",
          title: "Qual sua rota?",
          type: "image_question",
          position: 0,
          options: [
            { id: "route-a", label: "Rota A" },
            { id: "route-b", label: "Rota B" },
          ],
        },
      ],
    };
    const result = buildQuizAnalytics(
      [
        {
          version_id: imageQuestionVersion.id,
          status: "completed",
          current_question_id: null,
          answers: [
            {
              question_id: "route",
              answer_value: {
                selectedOptionIds: ["route-a"],
                selectedLabels: ["Rota A"],
              },
            },
          ],
        },
      ],
      [imageQuestionVersion]
    );

    expect(result.filterQuestions).toEqual([
      {
        questionId: "route",
        title: "Qual sua rota?",
        respondentCount: 1,
        answers: [
          { value: "Rota A", count: 1 },
          { value: "Rota B", count: 0 },
        ],
      },
    ]);
  });

  it("uses the saved formatted choice text when answer values lack option ids", () => {
    const result = buildQuizAnalytics(
      [
        {
          version_id: version.id,
          status: "completed",
          current_question_id: null,
          answers: [
            {
              question_id: "goal",
              answer_value: {},
              answer_text: "Vender mais",
            },
          ],
        },
      ],
      [version]
    );

    expect(
      result.filterQuestions.find((question) => question.questionId === "goal")
        ?.answers
    ).toEqual([
      { value: "Vender mais", count: 1 },
      { value: "Fortalecer a marca", count: 0 },
    ]);
  });
});
