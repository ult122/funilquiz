"use client";

import * as React from "react";
import { QUESTION_TYPE_META, type QuizQuestion } from "@/lib/quiz/types";

export function AnswerVariableConfig({
  question,
  onChange,
  className = "",
}: {
  question: QuizQuestion;
  onChange: (updater: (q: QuizQuestion) => QuizQuestion) => void;
  className?: string;
}) {
  const inputId = React.useId();
  const toggleId = React.useId();
  const hasOptions = QUESTION_TYPE_META[question.type].hasOptions;
  const variableName = question.appearance_config.answerVariable ?? "";
  const previewToken = variableName || "elo";
  const customOutputsEnabled = Boolean(
    question.appearance_config.answerVariableCustomOutputsEnabled
  );
  const customOutputs = question.appearance_config.answerVariableOutputs ?? {};

  return (
    <div
      className={`rounded-xl border border-violet-200 bg-violet-50/50 p-3 ${className}`.trim()}
    >
      <label
        htmlFor={inputId}
        className="block text-xs font-semibold text-slate-700 mb-1"
      >
        Variável desta resposta (opcional)
      </label>
      <input
        id={inputId}
        type="text"
        value={variableName}
        onChange={(event) => {
          const answerVariable = event.target.value
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9_]/g, "")
            .replace(/^[^a-z]+/, "");
          onChange((prev) => ({
            ...prev,
            appearance_config: {
              ...prev.appearance_config,
              answerVariable: answerVariable || undefined,
            },
          }));
        }}
        placeholder="ex.: elo"
        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
      />
      <p className="mt-1.5 text-[10px] leading-4 text-slate-500">
        Use letras, números e _. Depois insira{" "}
        <code>{`{{${previewToken}}}`}</code> em perguntas, descrições,
        explicações ou no resultado final.
      </p>

      {hasOptions && (
        <div className="mt-3 border-t border-violet-200/80 pt-3">
          <label
            htmlFor={toggleId}
            className="flex cursor-pointer items-start gap-2 text-xs text-slate-800"
          >
            <input
              id={toggleId}
              type="checkbox"
              checked={customOutputsEnabled}
              onChange={(event) =>
                onChange((prev) => ({
                  ...prev,
                  appearance_config: {
                    ...prev.appearance_config,
                    answerVariableCustomOutputsEnabled: event.target.checked,
                  },
                }))
              }
              className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded accent-violet-600"
            />
            <span>
              <span className="block font-semibold">
                Personalizar saída por alternativa
              </span>
              <span className="block text-[10px] leading-4 text-slate-500">
                O usuário marca a alternativa normal e só vê o texto programado
                quando você chamar <code>{`{{${previewToken}}}`}</code>.
              </span>
            </span>
          </label>

          {customOutputsEnabled && (
            <div className="mt-3 space-y-2.5">
              {!variableName && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[10px] leading-4 text-amber-800">
                  Preencha o nome da variável acima para chamar{" "}
                  <code>{`{{${previewToken}}}`}</code> nos textos.
                </p>
              )}

              {question.options.length === 0 ? (
                <p className="text-[11px] text-slate-500">
                  Adicione alternativas para definir a saída de cada resposta.
                </p>
              ) : (
                question.options.map((opt, idx) => {
                  const badge =
                    idx < 26 ? String.fromCharCode(65 + idx) : String(idx + 1);
                  const optLabel = opt.label || `Opção ${idx + 1}`;
                  const outputId = `${inputId}-opt-${opt.id}`;

                  return (
                    <div
                      key={opt.id}
                      className="rounded-lg border border-violet-200/80 bg-white/90 p-2"
                    >
                      <label
                        htmlFor={outputId}
                        className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-700"
                      >
                        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded bg-violet-100 px-1 text-[10px] font-bold text-violet-700">
                          {badge}
                        </span>
                        <span className="truncate" title={optLabel}>
                          {optLabel}
                        </span>
                      </label>
                      <textarea
                        id={outputId}
                        rows={2}
                        value={customOutputs[opt.id] ?? ""}
                        onChange={(event) => {
                          const nextValue = event.target.value;
                          onChange((prev) => {
                            const nextOutputs = {
                              ...(prev.appearance_config
                                .answerVariableOutputs ?? {}),
                            };
                            if (nextValue === "") {
                              delete nextOutputs[opt.id];
                            } else {
                              nextOutputs[opt.id] = nextValue;
                            }
                            return {
                              ...prev,
                              appearance_config: {
                                ...prev.appearance_config,
                                answerVariableOutputs:
                                  Object.keys(nextOutputs).length > 0
                                    ? nextOutputs
                                    : undefined,
                              },
                            };
                          });
                        }}
                        placeholder={`Saída ao chamar {{${previewToken}}} (vazio = usa "${optLabel}")`}
                        className="w-full resize-y rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-800 placeholder:text-slate-400"
                      />
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
