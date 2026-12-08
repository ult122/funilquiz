import { z } from "zod";
import type { QuizAnswerValue, QuizQuestion } from "./types";

export const questionTypeSchema = z.enum([
  "single_choice",
  "multiple_choice",
  "short_text",
  "long_text",
  "name",
  "email",
  "phone",
  "number",
  "date",
  "rating",
  "image_question",
  "image_choice",
]);

export function validateQuestionAnswer(
  question: QuizQuestion,
  value: QuizAnswerValue | undefined
): { valid: boolean; error?: string } {
  const v = value ?? {};
  const isChoice =
    question.type === "single_choice" ||
    question.type === "multiple_choice" ||
    question.type === "image_question" ||
    question.type === "image_choice";

  if (isChoice) {
    const selected = v.selectedOptionIds ?? [];
    if (question.required && selected.length === 0) {
      return { valid: false, error: "Selecione pelo menos uma opção para continuar." };
    }
    if (
      question.type === "multiple_choice" &&
      question.validation_config.minSelections &&
      selected.length > 0 &&
      selected.length < question.validation_config.minSelections
    ) {
      return {
        valid: false,
        error: `Selecione no mínimo ${question.validation_config.minSelections} opções.`,
      };
    }
    if (
      question.type === "multiple_choice" &&
      question.validation_config.maxSelections &&
      selected.length > question.validation_config.maxSelections
    ) {
      return {
        valid: false,
        error: `Selecione no máximo ${question.validation_config.maxSelections} opções.`,
      };
    }
    return { valid: true };
  }

  if (question.type === "rating") {
    const rating = v.rating;
    if (question.required && (rating === undefined || rating === null)) {
      return { valid: false, error: "Escolha uma nota na escala para continuar." };
    }
    if (rating !== undefined && rating !== null) {
      const max = question.validation_config.ratingMax ?? 5;
      if (rating < 1 || rating > max) {
        return { valid: false, error: `A nota deve ficar entre 1 e ${max}.` };
      }
    }
    return { valid: true };
  }

  if (question.type === "number") {
    const num = v.number;
    const textVal = v.text?.trim() ?? "";
    if (question.required && (num === undefined || Number.isNaN(num)) && textVal === "") {
      return { valid: false, error: "Informe um número válido." };
    }
    if (num !== undefined && !Number.isNaN(num)) {
      if (
        question.validation_config.min !== undefined &&
        num < question.validation_config.min
      ) {
        return {
          valid: false,
          error: `O valor mínimo é ${question.validation_config.min}.`,
        };
      }
      if (
        question.validation_config.max !== undefined &&
        num > question.validation_config.max
      ) {
        return {
          valid: false,
          error: `O valor máximo é ${question.validation_config.max}.`,
        };
      }
    }
    return { valid: true };
  }

  if (question.type === "date") {
    const dateStr = (v.date ?? v.text ?? "").trim();
    if (question.required && !dateStr) {
      return { valid: false, error: "Informe uma data para continuar." };
    }
    if (dateStr && Number.isNaN(Date.parse(dateStr))) {
      return { valid: false, error: "Informe uma data válida." };
    }
    return { valid: true };
  }

  const text = (v.text ?? "").trim();

  if (question.required && !text) {
    return { valid: false, error: "Este campo é obrigatório." };
  }

  if (!text) {
    return { valid: true };
  }

  if (question.type === "email") {
    const emailCheck = z.string().email().safeParse(text);
    if (!emailCheck.success) {
      return { valid: false, error: "Informe um endereço de e-mail válido." };
    }
  }

  if (question.type === "phone") {
    const digits = text.replace(/\D/g, "");
    if (digits.length < 8 || digits.length > 15) {
      return { valid: false, error: "Informe um telefone válido com DDD." };
    }
  }

  if (question.type === "name" && text.length < 2) {
    return { valid: false, error: "Informe seu nome (mínimo 2 caracteres)." };
  }

  if (
    question.validation_config.minLength &&
    text.length < question.validation_config.minLength
  ) {
    return {
      valid: false,
      error: `Digite pelo menos ${question.validation_config.minLength} caracteres.`,
    };
  }

  if (
    question.validation_config.maxLength &&
    text.length > question.validation_config.maxLength
  ) {
    return {
      valid: false,
      error: `Limite máximo de ${question.validation_config.maxLength} caracteres.`,
    };
  }

  return { valid: true };
}

export function formatAnswerText(
  question: Pick<QuizQuestion, "type" | "options">,
  value: QuizAnswerValue
): string {
  if (
    question.type === "single_choice" ||
    question.type === "multiple_choice" ||
    question.type === "image_question" ||
    question.type === "image_choice"
  ) {
    if (value.selectedLabels && value.selectedLabels.length > 0) {
      return value.selectedLabels.join(", ");
    }
    const ids = value.selectedOptionIds ?? [];
    if (ids.length === 0) return "";
    const labels = ids.map(
      (id) => question.options.find((opt) => opt.id === id)?.label ?? id
    );
    return labels.join(", ");
  }

  if (question.type === "rating") {
    return value.rating !== undefined ? String(value.rating) : "";
  }

  if (question.type === "number") {
    return value.number !== undefined ? String(value.number) : (value.text ?? "");
  }

  if (question.type === "date") {
    return value.date ?? value.text ?? "";
  }

  return (value.text ?? "").trim();
}
