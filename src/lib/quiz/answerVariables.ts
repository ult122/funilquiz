import type { QuizAnswerValue, QuizQuestion } from "./types";
import { formatAnswerText } from "./validation";

export type QuizAnswerVariables = Record<string, string>;

const CHOICE_QUESTION_TYPES = new Set([
  "single_choice",
  "multiple_choice",
  "image_question",
  "image_choice",
]);

export function resolveAnswerVariableText(
  question: Pick<QuizQuestion, "type" | "options" | "appearance_config">,
  value: QuizAnswerValue
): string {
  const { answerVariableCustomOutputsEnabled, answerVariableOutputs } =
    question.appearance_config;

  if (
    answerVariableCustomOutputsEnabled &&
    CHOICE_QUESTION_TYPES.has(question.type) &&
    answerVariableOutputs
  ) {
    const selectedIds = value.selectedOptionIds ?? [];
    if (selectedIds.length === 0) return "";

    return selectedIds
      .map((optionId) => {
        const customOutput = answerVariableOutputs[optionId]?.trim();
        if (customOutput) return customOutput;
        return question.options.find((opt) => opt.id === optionId)?.label ?? optionId;
      })
      .filter(Boolean)
      .join(", ");
  }

  return formatAnswerText(question, value);
}

export function remapAnswerVariableOutputs(
  outputs: Record<string, string> | undefined,
  optionIdMap: Map<string, string>
): Record<string, string> | undefined {
  if (!outputs) return undefined;
  const remapped: Record<string, string> = {};
  for (const [oldId, text] of Object.entries(outputs)) {
    const newId = optionIdMap.get(oldId);
    if (newId && text) {
      remapped[newId] = text;
    }
  }
  return Object.keys(remapped).length > 0 ? remapped : undefined;
}

export function buildAnswerVariables(
  questions: QuizQuestion[],
  answers: Record<string, QuizAnswerValue>
): QuizAnswerVariables {
  const variables: QuizAnswerVariables = {};
  for (const question of questions) {
    const key = question.appearance_config.answerVariable;
    if (!key) continue;
    const resolved = resolveAnswerVariableText(question, answers[question.id] ?? {});
    if (resolved || !Object.hasOwn(variables, key)) {
      variables[key] = resolved;
    }
  }
  return variables;
}

export function interpolateAnswerVariables(
  text: string,
  variables: QuizAnswerVariables
): string {
  function expand(value: string, resolving: Set<string>): string {
    return value.replace(/\{\{\s*([a-zA-Z][\w]*)\s*\}\}/g, (token, key: string) => {
      if (!Object.hasOwn(variables, key) || !variables[key] || resolving.has(key)) {
        return token;
      }

      const nextResolving = new Set(resolving);
      nextResolving.add(key);
      return expand(variables[key], nextResolving);
    });
  }

  return expand(text, new Set());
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
  function expandText(value: string, resolving: Set<string>): string {
    return value.replace(/\{\{\s*([a-zA-Z][\w]*)\s*\}\}/g, (token, key: string) => {
      if (!Object.hasOwn(variables, key) || !variables[key] || resolving.has(key)) {
        return token;
      }

      const nextResolving = new Set(resolving);
      nextResolving.add(key);
      return expandText(variables[key], nextResolving);
    });
  }

  return html.replace(/\{\{([\s\S]*?)\}\}/g, (token, contents: string) => {
    // Rich text can place formatting tags inside a token, for example
    // {{<span>tjogo</span>}}. Ignore those tags when resolving its key.
    const key = contents.replace(/<[^>]*>/g, "").trim();
    if (!/^[a-zA-Z][\w]*$/.test(key) || !Object.hasOwn(variables, key) || !variables[key]) {
      return token;
    }

    return escapeHtmlText(expandText(variables[key], new Set([key])));
  });
}
