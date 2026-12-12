import type { QuizAnswerValue, QuizQuestion } from "./types";
import { formatAnswerText } from "./validation";

export type QuizAnswerVariables = Record<string, string>;

export function buildAnswerVariables(
  questions: QuizQuestion[],
  answers: Record<string, QuizAnswerValue>
): QuizAnswerVariables {
  return Object.fromEntries(
    questions
      .filter((question) => question.appearance_config.answerVariable)
      .map((question) => [
        question.appearance_config.answerVariable!,
        formatAnswerText(question, answers[question.id] ?? {}),
      ])
  );
}

export function interpolateAnswerVariables(
  text: string,
  variables: QuizAnswerVariables
): string {
  return text.replace(/\{\{\s*([a-zA-Z][\w]*)\s*\}\}/g, (token, key: string) =>
    Object.hasOwn(variables, key) && variables[key] ? variables[key] : token
  );
}

export function escapeHtmlText(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]!);
}

export function interpolateAnswerVariablesInHtml(
  html: string,
  variables: QuizAnswerVariables
): string {
  return html.replace(/\{\{\s*([a-zA-Z][\w]*)\s*\}\}/g, (token, key: string) =>
    Object.hasOwn(variables, key) && variables[key]
      ? escapeHtmlText(variables[key])
      : token
  );
}
