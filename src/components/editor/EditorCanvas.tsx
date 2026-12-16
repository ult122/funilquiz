"use client";

import * as React from "react";
import { Monitor, Smartphone, ArrowRight, Check, ExternalLink } from "lucide-react";
import type {
  QuizBreakdownScreen,
  QuizQuestion,
  QuizSettingsConfig,
  QuizThemeConfig,
} from "@/lib/quiz/types";
import {
  getBorderRadiusPx,
  getCardRadiusPx,
  getFontFamilyCss,
  getSpacingClass,
  getTextSizeClasses,
} from "@/lib/quiz/themeStyles";
import type { EditorSelection } from "./QuestionSidebar";
import { sanitizeQuestionTitleHtml } from "@/lib/quiz/richText";
import { BreakdownLoadingIndicator } from "@/components/player/BreakdownLoadingIndicator";
import { getBreakdownContentOrder, getQuestionContentOrder } from "@/lib/quiz/breakdown";
import { QuizMedia } from "@/components/media/QuizMedia";
import { QuizContentColumns } from "@/components/media/QuizContentColumns";
import { getEndingContentOrder, getWelcomeContentOrder } from "@/lib/quiz/contentColumns";

function InlineAutoTextarea({
  value,
  onChange,
  className,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  className: string;
  placeholder?: string;
}) {
  const ref = React.useRef<HTMLTextAreaElement>(null);

  React.useLayoutEffect(() => {
    const textarea = ref.current;
    if (!textarea) return;
    textarea.style.height = "0px";
    textarea.style.height = `${textarea.scrollHeight}px`;
  }, [value]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      className={`min-w-0 max-w-full resize-none overflow-hidden whitespace-pre-wrap break-words [overflow-wrap:anywhere] ${className}`}
    />
  );
}

export function EditorCanvas({
  selection,
  questions,
  theme,
  settings,
  onUpdateWelcome,
  onUpdateEnding,
  onUpdateQuestion,
  onUpdateBreakdown,
}: {
  selection: EditorSelection;
  questions: QuizQuestion[];
  theme: QuizThemeConfig;
  settings: QuizSettingsConfig;
  onUpdateWelcome: (patch: Partial<QuizSettingsConfig["welcome"]>) => void;
  onUpdateEnding: (patch: Partial<QuizSettingsConfig["ending"]>) => void;
  onUpdateQuestion: (id: string, updater: (q: QuizQuestion) => QuizQuestion) => void;
  onUpdateBreakdown: (
    id: string,
    updater: (screen: QuizBreakdownScreen) => QuizBreakdownScreen
  ) => void;
}) {
  const [device, setDevice] = React.useState<"desktop" | "mobile">("desktop");
  const [previewSelected, setPreviewSelected] = React.useState<string[]>([]);

  const selectedQuestion =
    selection.kind === "question"
      ? questions.find((q) => q.id === selection.questionId) ?? questions[0] ?? null
      : null;
  const selectedBreakdown =
    selection.kind === "breakdown"
      ? settings.breakdowns.find(
          (screen) => screen.id === selection.breakdownId
        ) ?? null
      : null;

  const qIndex = selectedQuestion
    ? questions.findIndex((q) => q.id === selectedQuestion.id)
    : 0;
  const totalQuestions = Math.max(questions.length, 1);
  const progressPct = Math.round(((qIndex + 1) / totalQuestions) * 100);

  const textSizes = getTextSizeClasses(theme.textSize);
  const spacingClass = getSpacingClass(theme.spacing);
  const cardRadius = getCardRadiusPx(theme.borderRadius);
  const btnRadius = getBorderRadiusPx(theme.borderRadius);
  const hideContentCard = Boolean(
    (selection.kind === "question" && selectedQuestion?.appearance_config.hideContentCard) ||
    (selection.kind === "breakdown" && selectedBreakdown?.hideContentCard) ||
    (selection.kind === "welcome" && settings.welcome.hideContentCard) ||
    (selection.kind === "ending" && settings.ending.hideContentCard) ||
    (selection.kind === "report" && settings.report.hideContentCard)
  );
  const contentGapClass = theme.spacing === "compact"
    ? "space-y-3"
    : theme.spacing === "spacious"
      ? "space-y-6"
      : "space-y-4";

  const questionAnswerPreview = selectedQuestion ? (
    selectedQuestion.options.length > 0 ? (
                    <div
                      className={`grid gap-2.5 ${
                        selectedQuestion.type === "image_choice"
                          ? device === "mobile"
                            ? "grid-cols-1"
                            : "grid-cols-2"
                          : "grid-cols-1"
                      }`}
                    >
                      {selectedQuestion.options.map((opt) => {
                        const isPicked = previewSelected.includes(opt.id);
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              setPreviewSelected((prev) =>
                                selectedQuestion.type === "multiple_choice"
                                  ? prev.includes(opt.id)
                                    ? prev.filter((x) => x !== opt.id)
                                    : [...prev, opt.id]
                                  : [opt.id]
                              )
                            }
                            className={`flex items-center gap-3 p-3.5 text-left transition-all cursor-pointer ${textSizes.option}`}
                            style={{
                              borderRadius:
                                theme.optionStyle === "pill"
                                  ? "9999px"
                                  : btnRadius,
                              borderWidth: "1px",
                              borderStyle: "solid",
                              borderColor: isPicked
                                ? theme.buttonColor
                                : theme.borderColor,
                              backgroundColor: isPicked
                                ? `${theme.buttonColor}15`
                                : "transparent",
                            }}
                          >
                            {opt.image_url && <QuizMedia url={opt.image_url} alt={opt.label} className="h-14 w-14 rounded-lg object-cover shrink-0" />}
                            <span className="flex-1 font-medium">{opt.label}</span>
                            {isPicked && (
                              <Check
                                className="h-4 w-4 shrink-0"
                                style={{ color: theme.buttonColor }}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : selectedQuestion.type === "rating" ? (
                    <div className="flex flex-wrap justify-center gap-2 pt-1">
                      {Array.from(
                        { length: selectedQuestion.validation_config.ratingMax ?? 5 },
                        (_, i) => i + 1
                      ).map((num) => (
                        <span
                          key={num}
                          className="flex h-11 w-11 items-center justify-center font-semibold border"
                          style={{
                            borderRadius: btnRadius,
                            borderColor: theme.borderColor,
                          }}
                        >
                          {num}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <input
                      type="text"
                      disabled
                      placeholder={
                        selectedQuestion.validation_config.placeholder ||
                        "Campo de resposta do participante..."
                      }
                      className="w-full px-4 py-3 text-sm bg-transparent border opacity-75"
                      style={{
                        borderRadius: btnRadius,
                        borderColor: theme.borderColor,
                      }}
                    />
                  )
  ) : null;

  return (
    <section className="flex h-full flex-col overflow-hidden bg-[#f0f1f4]">
      {/* Barra de dispositivo */}
      <div className="glass-toolbar flex items-center justify-between gap-3 border-x-0 border-t-0 border-b-black/[0.05] px-4 py-2.5">
        <span className="truncate text-xs font-medium text-[#6e6e73]">
          <span className="sm:hidden">Prévia do quiz</span>
          <span className="hidden sm:inline">
            Pré-visualização em tempo real (clique no texto para editar direto)
          </span>
        </span>
        <div className="inline-flex shrink-0 items-center rounded-full border border-black/[0.06] bg-black/[0.035] p-0.5">
          <button
            type="button"
            onClick={() => setDevice("desktop")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
              device === "desktop"
                ? "bg-[#1d1d1f] text-white shadow-[0_3px_8px_rgba(0,0,0,0.18)]"
                : "text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#2b2b30]"
            }`}
          >
            <Monitor className="h-3.5 w-3.5" />
            Desktop
          </button>
          <button
            type="button"
            onClick={() => setDevice("mobile")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
              device === "mobile"
                ? "bg-[#1d1d1f] text-white shadow-[0_3px_8px_rgba(0,0,0,0.18)]"
                : "text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#2b2b30]"
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            Celular
          </button>
        </div>
      </div>

      {/* Área central */}
      <div className="flex min-h-0 flex-1 items-start justify-center overflow-y-auto p-4 sm:p-8">
        <div
          className={`my-auto flex flex-col overflow-hidden border transition-all duration-200 shadow-[0_18px_48px_-24px_rgba(20,20,25,0.28)] ${
            device === "mobile"
              ? "w-[min(380px,100%)] min-h-[640px] rounded-[2rem] border-[7px] border-[#2b2b30]"
              : "w-full max-w-2xl min-h-[460px] rounded-[24px] border-[#e5e5ea]"
          }`}
          style={{
            backgroundColor: theme.backgroundColor,
            color: theme.textColor,
            fontFamily: getFontFamilyCss(theme.fontFamily),
          }}
        >
          {/* Capa */}
          {theme.coverImageUrl && (
            <div className="h-32 w-full overflow-hidden">
              <QuizMedia url={theme.coverImageUrl} alt="Capa do quiz" className="h-full w-full object-cover" />
            </div>
          )}

          {/* Barra de progresso */}
          {selection.kind === "question" && theme.progressStyle !== "hidden" && (
            <div className="px-6 pt-4">
              {theme.progressStyle === "bar" && (
                <div className="h-1.5 w-full rounded-full bg-black/10 overflow-hidden">
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${progressPct}%`,
                      backgroundColor: theme.progressColor,
                    }}
                  />
                </div>
              )}
              {theme.progressStyle === "percentage" && (
                <p
                  className="text-xs font-semibold text-right"
                  style={{ color: theme.mutedTextColor }}
                >
                  {progressPct}% concluído
                </p>
              )}
              {theme.progressStyle === "steps" && (
                <p
                  className="text-xs font-semibold"
                  style={{ color: theme.mutedTextColor }}
                >
                  Pergunta {qIndex + 1} de {totalQuestions}
                </p>
              )}
            </div>
          )}

          <div className={`flex-1 flex flex-col justify-center ${device === "mobile" ? "p-5" : "p-5 sm:p-8"}`}>
            {/* Logo */}
            {theme.logoUrl && (
              <div className="mb-4 flex justify-center">
                <QuizMedia url={theme.logoUrl} alt="Logo" className="h-10 w-auto object-contain" />
              </div>
            )}

            <div
              className={`w-full ${hideContentCard ? contentGapClass : spacingClass}`}
              style={{
                backgroundColor: hideContentCard ? "transparent" : theme.surfaceColor,
                borderRadius: hideContentCard ? 0 : cardRadius,
                borderWidth: hideContentCard ? 0 : `${theme.borderWidth}px`,
                borderStyle: hideContentCard ? "none" : "solid",
                borderColor: hideContentCard ? "transparent" : theme.borderColor,
              }}
            >
              {selection.kind === "welcome" ? (
                <div className="text-center space-y-4">
                  {getWelcomeContentOrder(settings.welcome).map((key) => {
                    if (key === "image") return settings.welcome.imageUrl ? <QuizMedia key={key} url={settings.welcome.imageUrl} alt="Boas-vindas" className="mx-auto max-h-48 rounded-xl object-cover" /> : null;
                    if (key === "title") return settings.welcome.titleHtml ? (
                      <h2 key={key} className={`w-full px-2 font-bold leading-snug ${textSizes.title}`} style={{ color: theme.textColor }} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(settings.welcome.titleHtml) }} />
                    ) : (
                      <InlineAutoTextarea key={key} value={settings.welcome.title} onChange={(title) => onUpdateWelcome({ title, titleHtml: undefined })} className={`w-full rounded-lg bg-transparent px-2 text-center font-bold outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f]/30 ${textSizes.title}`} />
                    );
                    if (key === "description") return settings.welcome.descriptionHtml ? (
                      <div key={key} className={`w-full px-2 text-center ${textSizes.description}`} style={{ color: theme.mutedTextColor }} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(settings.welcome.descriptionHtml) }} />
                    ) : (
                      <textarea key={key} rows={2} value={settings.welcome.description} onChange={(event) => onUpdateWelcome({ description: event.target.value, descriptionHtml: undefined })} className={`w-full resize-none rounded-lg bg-transparent px-2 text-center outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f]/30 ${textSizes.description}`} style={{ color: theme.mutedTextColor }} />
                    );
                    if (key.startsWith("extra-image:")) {
                      const item = settings.welcome.extraImages?.find((extra) => `extra-image:${extra.id}` === key);
                      return item?.imageUrl ? <QuizMedia key={key} url={item.imageUrl} alt="Imagem adicional" className="mx-auto max-h-48 rounded-xl object-cover" /> : null;
                    }
                    if (key.startsWith("text:")) {
                      const item = settings.welcome.extraTexts?.find((extra) => `text:${extra.id}` === key);
                      return item?.html ? <div key={key} className={`px-2 ${textSizes.description}`} style={{ color: theme.mutedTextColor }} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(item.html) }} /> : item ? <p key={key} className={`whitespace-pre-line px-2 ${textSizes.description}`} style={{ color: theme.mutedTextColor }}>{item.text}</p> : null;
                    }
                    const block = settings.welcome.columnBlocks?.find((item) => `columns:${item.id}` === key);
                    return block ? <QuizContentColumns key={key} block={block} mutedTextColor={theme.mutedTextColor} textClassName={textSizes.description} /> : null;
                  })}
                  {settings.welcome.showQuestionCount && (
                    <p
                      className="text-xs font-medium"
                      style={{ color: theme.mutedTextColor }}
                    >
                      {questions.length}{" "}
                      {questions.length === 1 ? "pergunta" : "perguntas"}
                    </p>
                  )}
                  <div className="pt-2">
                    <span
                      className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold shadow-xs"
                      style={{
                        backgroundColor: theme.buttonColor,
                        color: theme.buttonTextColor,
                        borderRadius: btnRadius,
                      }}
                    >
                      {settings.welcome.buttonText}
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              ) : selection.kind === "ending" ? (
                <div className="text-center space-y-4">
                  {getEndingContentOrder(settings.ending).map((key) => {
                    if (key === "image") return settings.ending.imageUrl ? <QuizMedia key={key} url={settings.ending.imageUrl} alt="Tela final" className="mx-auto max-h-48 rounded-xl object-cover" /> : null;
                    if (key === "title") return <InlineAutoTextarea key={key} value={settings.ending.title} onChange={(title) => onUpdateEnding({ title })} className={`w-full rounded-lg bg-transparent px-2 text-center font-bold outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f]/30 ${textSizes.title}`} />;
                    if (key === "description") return <textarea key={key} rows={2} value={settings.ending.description} onChange={(event) => onUpdateEnding({ description: event.target.value })} className={`w-full resize-none rounded-lg bg-transparent px-2 text-center outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f]/30 ${textSizes.description}`} style={{ color: theme.mutedTextColor }} />;
                    if (key.startsWith("extra-image:")) {
                      const item = settings.ending.extraImages?.find((extra) => `extra-image:${extra.id}` === key);
                      return item?.imageUrl ? <QuizMedia key={key} url={item.imageUrl} alt="Imagem adicional" className="mx-auto max-h-48 rounded-xl object-cover" /> : null;
                    }
                    if (key.startsWith("text:")) {
                      const item = settings.ending.extraTexts?.find((extra) => `text:${extra.id}` === key);
                      return item?.html ? <div key={key} className={`px-2 ${textSizes.description}`} style={{ color: theme.mutedTextColor }} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(item.html) }} /> : item ? <p key={key} className={`whitespace-pre-line px-2 ${textSizes.description}`} style={{ color: theme.mutedTextColor }}>{item.text}</p> : null;
                    }
                    const block = settings.ending.columnBlocks?.find((item) => `columns:${item.id}` === key);
                    return block ? <QuizContentColumns key={key} block={block} mutedTextColor={theme.mutedTextColor} textClassName={textSizes.description} /> : null;
                  })}
                  {settings.ending.showButton && (
                    <div className="pt-2">
                      <span
                        className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold"
                        style={{
                          backgroundColor: theme.buttonColor,
                          color: theme.buttonTextColor,
                          borderRadius: btnRadius,
                        }}
                      >
                        {settings.ending.buttonText || "Continuar"}
                        <ExternalLink className="h-4 w-4" />
                      </span>
                    </div>
                  )}
                </div>
              ) : selection.kind === "report" ? (
                <div className="space-y-4">
                  <div className="text-center">
                    <p className="text-xs font-semibold uppercase tracking-wide text-violet-600">
                      Relatório personalizado
                    </p>
                    <h2 className={`mt-2 font-bold ${textSizes.title}`}>
                      {settings.report.categories[0]?.title || "Seu resultado"}
                    </h2>
                    <p
                      className={`mt-2 ${textSizes.description}`}
                      style={{ color: theme.mutedTextColor }}
                    >
                      {settings.report.categories[0]?.summary ||
                        "A prévia do resultado será definida pelas respostas e pontuação."}
                    </p>
                  </div>
                  {settings.report.categories[0]?.recommendations && (
                    <div
                      className="rounded-xl border p-4 text-sm"
                      style={{ borderColor: theme.borderColor }}
                    >
                      <p className="mb-1 text-xs font-semibold">Recomendações</p>
                      <p style={{ color: theme.mutedTextColor }}>
                        {settings.report.categories[0].recommendations}
                      </p>
                    </div>
                  )}
                  {!settings.report.enabled && (
                    <p className="text-center text-xs text-amber-700">
                      Ative o relatório para exibi-lo ao concluir o quiz.
                    </p>
                  )}
                </div>
              ) : selectedBreakdown ? (
                <div className="space-y-4 text-center">
                  {selectedBreakdown.showLoadingIndicator && (
                    <BreakdownLoadingIndicator color={theme.buttonColor} progress={0} style={selectedBreakdown.loadingIndicatorStyle} />
                  )}
                  {getBreakdownContentOrder(selectedBreakdown).map((key) => {
                    if (key === "title") return selectedBreakdown.titleHtml ? (
                      <h2 key={key} className={`w-full px-2 font-bold leading-snug ${textSizes.title}`} style={{ color: theme.textColor }} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(selectedBreakdown.titleHtml) }} />
                    ) : (
                      <InlineAutoTextarea
                        key={key}
                        value={selectedBreakdown.title}
                        placeholder="Breaking down"
                        onChange={(title) => onUpdateBreakdown(selectedBreakdown.id, (screen) => ({ ...screen, title }))}
                        className={`w-full rounded-lg bg-transparent px-2 text-center font-bold outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f]/30 ${textSizes.title}`}
                      />
                    );
                    if (key.startsWith("columns:")) {
                      const block = selectedBreakdown.columnBlocks?.find((item) => `columns:${item.id}` === key);
                      return block ? <QuizContentColumns key={key} block={block} mutedTextColor={theme.mutedTextColor} textClassName={textSizes.description} /> : null;
                    }
                    if (key === "image") return selectedBreakdown.imageUrl ? (
                      <QuizMedia key={key} url={selectedBreakdown.imageUrl} alt={selectedBreakdown.title || "Breaking down"} className="mx-auto max-h-52 w-full rounded-xl object-cover" />
                    ) : null;
                    if (key === "description") return selectedBreakdown.descriptionHtml ? (
                      <div key={key} className={`w-full px-2 text-center ${textSizes.description}`} style={{ color: theme.mutedTextColor }} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(selectedBreakdown.descriptionHtml) }} />
                    ) : (
                      <textarea key={key} rows={4} value={selectedBreakdown.description} placeholder="Escreva aqui o texto principal..." onChange={(event) => onUpdateBreakdown(selectedBreakdown.id, (screen) => ({ ...screen, description: event.target.value }))} className={`w-full resize-none rounded-lg bg-transparent px-2 text-center outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f]/30 ${textSizes.description}`} style={{ color: theme.mutedTextColor }} />
                    );
                    if (key.startsWith("extra-image:")) {
                      const item = selectedBreakdown.extraImages?.find((extra) => `extra-image:${extra.id}` === key);
                      return item?.imageUrl ? <QuizMedia key={key} url={item.imageUrl} alt="Imagem adicional" className="mx-auto max-h-52 w-full rounded-xl object-cover" /> : null;
                    }
                    const item = selectedBreakdown.extraTexts?.find((extra) => `text:${extra.id}` === key);
                    if (!item) return null;
                    return item.html ? (
                      <div key={key} className={`w-full px-2 text-center ${textSizes.description}`} style={{ color: theme.mutedTextColor }} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(item.html) }} />
                    ) : <p key={key} className={`w-full whitespace-pre-line px-2 ${textSizes.description}`} style={{ color: theme.mutedTextColor }}>{item.text}</p>;
                  })}
                  <span
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold shadow-xs"
                    style={{
                      backgroundColor: theme.buttonColor,
                      color: theme.buttonTextColor,
                      borderRadius: btnRadius,
                    }}
                  >
                    {selectedBreakdown.buttonText || "Continuar"}
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              ) : selectedQuestion ? (
                <div
                  className={`space-y-4 ${
                    theme.questionLayout === "centered" ? "text-center" : "text-left"
                  }`}
                >
                  {getQuestionContentOrder(selectedQuestion).map((key) => {
                    if (key === "title") return selectedQuestion.appearance_config.titleHtml ? (
                      <h2 key={key} className={`w-full px-1 font-bold leading-snug ${textSizes.title}`} style={{ color: theme.textColor }} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(selectedQuestion.appearance_config.titleHtml) }} />
                    ) : (
                      <InlineAutoTextarea key={key} value={selectedQuestion.title} onChange={(title) => onUpdateQuestion(selectedQuestion.id, (prev) => ({ ...prev, title, appearance_config: { ...prev.appearance_config, titleHtml: undefined } }))} className={`w-full rounded-lg bg-transparent px-1 font-bold outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f]/30 ${theme.questionLayout === "centered" ? "text-center" : "text-left"} ${textSizes.title}`} />
                    );
                    if (key === "description") return selectedQuestion.appearance_config.descriptionHtml ? (
                      <div key={key} className={`w-full px-1 ${theme.questionLayout === "centered" ? "text-center" : "text-left"} ${textSizes.description}`} style={{ color: theme.mutedTextColor }} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(selectedQuestion.appearance_config.descriptionHtml) }} />
                    ) : (
                      <textarea key={key} rows={2} value={selectedQuestion.description ?? ""} placeholder="Clique para adicionar uma descri??o..." onChange={(e) => onUpdateQuestion(selectedQuestion.id, (prev) => ({ ...prev, description: e.target.value || null }))} className={`w-full resize-none rounded-lg bg-transparent px-1 outline-none focus-visible:ring-2 focus-visible:ring-[#1d1d1f]/30 ${theme.questionLayout === "centered" ? "text-center" : "text-left"} ${textSizes.description}`} style={{ color: theme.mutedTextColor }} />
                    );
                    if (key === "image") return selectedQuestion.media_url ? (
                      <QuizMedia key={key} url={selectedQuestion.media_url} alt={selectedQuestion.title} className="w-full max-h-52 rounded-xl object-cover" />
                    ) : null;
                    if (key === "answers") return <React.Fragment key={key}>{questionAnswerPreview}</React.Fragment>;
                    if (key.startsWith("extra-image:")) {
                      const image = selectedQuestion.appearance_config.extraImages?.find((extra) => `extra-image:${extra.id}` === key);
                      return image?.imageUrl ? <QuizMedia key={key} url={image.imageUrl} alt="Imagem adicional" className="w-full max-h-52 rounded-xl object-cover" /> : null;
                    }
                    const item = selectedQuestion.appearance_config.extraTexts?.find((extra) => `text:${extra.id}` === key);
                    if (!item) return null;
                    return item.html ? (
                      <div key={key} className={`w-full px-1 ${theme.questionLayout === "centered" ? "text-center" : "text-left"} ${textSizes.description}`} style={{ color: theme.mutedTextColor }} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(item.html) }} />
                    ) : <p key={key} className={`w-full whitespace-pre-line px-1 ${textSizes.description}`} style={{ color: theme.mutedTextColor }}>{item.text}</p>;
                  })}

                  <div className="pt-2 flex justify-end">
                    <span
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold"
                      style={{
                        backgroundColor: theme.buttonColor,
                        color: theme.buttonTextColor,
                        borderRadius: btnRadius,
                      }}
                    >
                      {selectedQuestion.appearance_config.buttonText || "Continuar"}
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-center text-sm opacity-70">
                  Adicione uma pergunta no menu à esquerda para começar.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
