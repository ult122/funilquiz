"use client";

import * as React from "react";
import { Check } from "lucide-react";
import type {
  QuizAnswerValue,
  QuizQuestion,
  QuizThemeConfig,
} from "@/lib/quiz/types";
import { getBorderRadiusPx, getTextSizeClasses } from "@/lib/quiz/themeStyles";
import { sanitizeQuestionTitleHtml } from "@/lib/quiz/richText";
import { getQuestionContentOrder } from "@/lib/quiz/breakdown";
import { interpolateAnswerVariables, interpolateAnswerVariablesInHtml, type QuizAnswerVariables } from "@/lib/quiz/answerVariables";
import { QuizMedia } from "@/components/media/QuizMedia";

export function QuestionRenderer({
  question,
  theme,
  value,
  variables,
  error,
  onSelectChoice,
  onSelectRating,
  onTextChange,
  onSubmitEnter,
}: {
  question: QuizQuestion;
  theme: QuizThemeConfig;
  value: QuizAnswerValue | undefined;
  variables: QuizAnswerVariables;
  error: string | null;
  onSelectChoice: (optionId: string, isMultiple: boolean) => void;
  onSelectRating: (score: number) => void;
  onTextChange: (nextVal: QuizAnswerValue) => void;
  onSubmitEnter: () => void;
}) {
  const textSizes = getTextSizeClasses(theme.textSize);
  const btnRadius = getBorderRadiusPx(theme.borderRadius);
  const selectedIds = value?.selectedOptionIds ?? [];
  const titleHtml = question.appearance_config.titleHtml
    ? sanitizeQuestionTitleHtml(interpolateAnswerVariablesInHtml(question.appearance_config.titleHtml, variables))
    : null;
  const descriptionHtml = question.appearance_config.descriptionHtml
    ? sanitizeQuestionTitleHtml(interpolateAnswerVariablesInHtml(question.appearance_config.descriptionHtml, variables))
    : null;

  const isChoice =
    question.type === "single_choice" ||
    question.type === "multiple_choice" ||
    question.type === "image_question" ||
    question.type === "image_choice";

  const isMultiple = question.type === "multiple_choice";

  const answerContent = (
    <>
      {isChoice && (
        <div
          className={`grid gap-2.5 pt-1 ${
            question.type === "image_choice"
              ? "grid-cols-1 sm:grid-cols-2"
              : "grid-cols-1"
          }`}
        >
          {question.options.map((opt, idx) => {
            const isSelected = selectedIds.includes(opt.id);
            const letter = String.fromCharCode(65 + idx);
            return (
              <button
                key={opt.id}
                type="button"
                role={isMultiple ? "checkbox" : undefined}
                aria-checked={isMultiple ? isSelected : undefined}
                onClick={() => onSelectChoice(opt.id, isMultiple)}
                className={`group flex items-center gap-3 p-3.5 text-left transition-all cursor-pointer active:scale-[0.99] ${textSizes.option}`}
                style={{
                  borderRadius:
                    theme.optionStyle === "pill" ? "9999px" : btnRadius,
                  borderWidth: theme.optionStyle === "minimal" ? "0px" : "1.5px",
                  borderStyle: "solid",
                  borderColor: isSelected
                    ? theme.buttonColor
                    : theme.borderColor,
                  backgroundColor: isSelected
                    ? `${theme.buttonColor}18`
                    : theme.optionStyle === "minimal"
                      ? "rgba(0,0,0,0.03)"
                      : "transparent",
                }}
              >
                {isMultiple && (
                  <span
                    aria-hidden="true"
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border-2 transition-colors"
                    style={{
                      borderColor: isSelected
                        ? theme.buttonColor
                        : theme.mutedTextColor,
                      backgroundColor: isSelected
                        ? theme.buttonColor
                        : "transparent",
                      color: theme.buttonTextColor,
                    }}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                  </span>
                )}
                {opt.image_url ? (
                  <QuizMedia url={opt.image_url} alt={opt.label} className="h-14 w-14 rounded-lg object-cover shrink-0" />
                ) : !isMultiple ? (
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded-md text-xs font-bold shrink-0 transition-colors"
                    style={{
                      backgroundColor: isSelected
                        ? theme.buttonColor
                        : "rgba(0,0,0,0.06)",
                      color: isSelected ? theme.buttonTextColor : theme.textColor,
                    }}
                  >
                    {letter}
                  </span>
                ) : null}
                <span className="flex-1 font-medium">{opt.labelHtml ? <span dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(interpolateAnswerVariablesInHtml(opt.labelHtml, variables)) }} /> : opt.label}</span>
                {!isMultiple && isSelected && (
                  <Check
                    className="h-5 w-5 shrink-0"
                    style={{ color: theme.buttonColor }}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Escala de avaliação */}
      {question.type === "rating" && (
        <div className="space-y-2 pt-2">
          <div className="flex flex-wrap justify-center gap-2">
            {Array.from(
              { length: question.validation_config.ratingMax ?? 5 },
              (_, i) => i + 1
            ).map((num) => {
              const active = value?.rating === num;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => onSelectRating(num)}
                  className="flex h-12 w-12 items-center justify-center font-bold text-base transition-all cursor-pointer active:scale-95"
                  style={{
                    borderRadius: btnRadius,
                    borderWidth: "1.5px",
                    borderStyle: "solid",
                    borderColor: active ? theme.buttonColor : theme.borderColor,
                    backgroundColor: active ? theme.buttonColor : "transparent",
                    color: active ? theme.buttonTextColor : theme.textColor,
                  }}
                >
                  {num}
                </button>
              );
            })}
          </div>
          {(question.validation_config.ratingLabelLow ||
            question.validation_config.ratingLabelHigh) && (
            <div
              className="flex justify-between text-xs px-1"
              style={{ color: theme.mutedTextColor }}
            >
              <span>{question.validation_config.ratingLabelLow ?? ""}</span>
              <span>{question.validation_config.ratingLabelHigh ?? ""}</span>
            </div>
          )}
        </div>
      )}

      {/* Texto longo */}
      {question.type === "long_text" && (
        <textarea
          rows={4}
          value={value?.text ?? ""}
          onChange={(e) => onTextChange({ text: e.target.value })}
          placeholder={
            question.validation_config.placeholder || "Escreva sua resposta aqui..."
          }
          className="w-full px-4 py-3 text-base bg-transparent border outline-none transition-colors focus:ring-2"
          style={{
            borderRadius: btnRadius,
            borderColor: error ? "#e11d48" : theme.borderColor,
          }}
        />
      )}

      {/* Campos de linha única (short_text, name, email, phone, number, date) */}
      {(question.type === "short_text" ||
        question.type === "name" ||
        question.type === "email" ||
        question.type === "phone" ||
        question.type === "number" ||
        question.type === "date") && (
        <input
          type={
            question.type === "email"
              ? "email"
              : question.type === "phone"
                ? "tel"
                : question.type === "number"
                  ? "number"
                  : question.type === "date"
                    ? "date"
                    : "text"
          }
          autoComplete={
            question.type === "name"
              ? "name"
              : question.type === "email"
                ? "email"
                : question.type === "phone"
                  ? "tel"
                  : undefined
          }
          value={
            question.type === "number"
              ? value?.number !== undefined
                ? String(value.number)
                : (value?.text ?? "")
              : question.type === "date"
                ? (value?.date ?? value?.text ?? "")
                : (value?.text ?? "")
          }
          onChange={(e) => {
            const raw = e.target.value;
            if (question.type === "number") {
              onTextChange({
                number: raw === "" ? undefined : Number(raw),
                text: raw,
              });
            } else if (question.type === "date") {
              onTextChange({ date: raw, text: raw });
            } else {
              onTextChange({ text: raw });
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onSubmitEnter();
            }
          }}
          placeholder={
            question.validation_config.placeholder ||
            (question.type === "name"
              ? "Seu nome completo"
              : question.type === "email"
                ? "seu@email.com"
                : question.type === "phone"
                  ? "(11) 99999-9999"
                  : "Digite sua resposta...")
          }
          className="w-full px-4 py-3.5 text-base bg-transparent border outline-none transition-colors focus:ring-2"
          style={{
            borderRadius: btnRadius,
            borderColor: error ? "#e11d48" : theme.borderColor,
          }}
        />
      )}

    </>
  );

  return (
    <div
      className={`space-y-4 ${
        theme.questionLayout === "centered" ? "text-center" : "text-left"
      }`}
    >
      {getQuestionContentOrder(question).map((key) => {
        if (key === "title") return (
          <h2 key={key} className={`whitespace-pre-wrap break-words [overflow-wrap:anywhere] font-bold leading-snug ${textSizes.title}`}>
            {titleHtml ? <span dangerouslySetInnerHTML={{ __html: titleHtml }} /> : interpolateAnswerVariables(question.title, variables)}
            {question.required && <span className="ml-1 text-rose-500" aria-hidden="true">*</span>}
          </h2>
        );
        if (key === "description") return descriptionHtml ? (
          <div key={key} className={`leading-relaxed ${textSizes.description}`} style={{ color: theme.mutedTextColor }} dangerouslySetInnerHTML={{ __html: descriptionHtml }} />
        ) : question.description ? (
          <p key={key} className={`leading-relaxed ${textSizes.description}`} style={{ color: theme.mutedTextColor }}>{interpolateAnswerVariables(question.description, variables)}</p>
        ) : null;
        if (key === "image") return question.media_url ? (
          <div key={key} className="overflow-hidden rounded-xl">
            <QuizMedia url={question.media_url} alt={question.title} className="w-full max-h-60 object-cover" autoPlay />
          </div>
        ) : null;
        if (key === "answers") return <React.Fragment key={key}>{answerContent}</React.Fragment>;
        if (key.startsWith("extra-image:")) {
          const image = question.appearance_config.extraImages?.find((extra) => `extra-image:${extra.id}` === key);
          return image?.imageUrl ? <div key={key} className="overflow-hidden rounded-xl"><QuizMedia url={image.imageUrl} alt="Imagem adicional" className="w-full max-h-60 object-cover" autoPlay /></div> : null;
        }
        const item = question.appearance_config.extraTexts?.find((extra) => `text:${extra.id}` === key);
        if (!item?.text) return null;
        return item.html ? (
          <div key={key} className={`leading-relaxed ${textSizes.description}`} style={{ color: theme.mutedTextColor }} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(interpolateAnswerVariablesInHtml(item.html, variables)) }} />
        ) : (
          <p key={key} className={`whitespace-pre-line leading-relaxed ${textSizes.description}`} style={{ color: theme.mutedTextColor }}>{interpolateAnswerVariables(item.text, variables)}</p>
        );
      })}
      {error && <p className="text-sm font-medium text-rose-600" role="alert">{error}</p>}
    </div>
  );
}
