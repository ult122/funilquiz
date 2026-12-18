"use client";

import * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, ArrowRight, BadgeCheck, CircleAlert, CircleCheck, CircleDollarSign, ContactRound, ExternalLink, Flag, Heart, Info, Lightbulb, RotateCcw, Play, ShieldAlert, ShieldCheck, Star, TriangleAlert } from "lucide-react";
import type {
  PublishedQuizSnapshot,
  QuizBreakdownScreen,
  QuizAnswerValue,
  QuizColumnLayoutBlock,
  QuizCanvasBlock,
  QuizQuestion,
  QuizReportResult,
  QuizThemeConfig,
} from "@/lib/quiz/types";
import {
  getBorderRadiusPx,
  getCardRadiusPx,
  getFontFamilyCss,
  getAutoContrastColors,
  getSpacingClass,
  getTextSizeClasses,
} from "@/lib/quiz/themeStyles";
import { formatAnswerText, validateQuestionAnswer } from "@/lib/quiz/validation";
import { sanitizeExternalUrl } from "@/lib/utils/slug";
import { QuestionRenderer } from "./QuestionRenderer";
import { BreakdownLoadingIndicator } from "./BreakdownLoadingIndicator";
import { getBreakdownContentOrder } from "@/lib/quiz/breakdown";
import { SaveIndicator, type AutoSaveStatus } from "./SaveIndicator";
import { buildQuestionPath, getNextQuestionId } from "@/lib/quiz/flow";
import { calculateQuizReport } from "@/lib/quiz/results";
import { TrackingPixels } from "./TrackingPixels";
import { buildAnswerVariables, interpolateAnswerVariables, interpolateAnswerVariablesInHtml } from "@/lib/quiz/answerVariables";
import { sanitizeQuestionTitleHtml } from "@/lib/quiz/richText";
import { QuizMedia } from "@/components/media/QuizMedia";
import { QuizContentColumns } from "@/components/media/QuizContentColumns";
import { getEndingContentOrder, getWelcomeContentOrder } from "@/lib/quiz/contentColumns";

interface StoredSessionData {
  resumeToken: string;
  sessionId: string;
}

interface PendingAnswerPayload {
  questionId: string;
  questionTitle: string;
  questionType: QuizQuestion["type"];
  answerValue: QuizAnswerValue;
  answerText: string;
  currentQuestionId: string | null;
}

interface BreakdownContinuation {
  sourceIndex: number;
  sourceQuestionId: string | null;
  nextQuestionId: string | null;
  answer?: QuizAnswerValue;
}

interface BreakdownHistory extends BreakdownContinuation {
  screens: QuizBreakdownScreen[];
}

function CanvasColumns({ layout, mutedTextColor, transformText, transformHtml = (html) => html }: { layout?: QuizColumnLayoutBlock; mutedTextColor: string; transformText: (text: string) => string; transformHtml?: (html: string) => string }) {
  if (!layout) return null;
  return <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))` }}>{layout.items.map((item) => <div key={item.id} className="min-w-0">{item.type === "image" ? item.imageUrl ? <QuizMedia url={item.imageUrl} alt={item.text || "Imagem da coluna"} className="h-36 w-full rounded-xl object-cover" /> : null : item.type === "video" ? item.imageUrl ? <QuizMedia url={item.imageUrl} alt="Vídeo da coluna" className="aspect-video w-full rounded-xl bg-black object-contain" /> : null : item.html ? <div style={{ color: mutedTextColor }} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(transformHtml(item.html)) }} /> : <p className="whitespace-pre-wrap" style={{ color: mutedTextColor }}>{transformText(item.text)}</p>}</div>)}</div>;
}

function CanvasTextBlock({ block, className, color, answerVariables }: { block: { content: string; contentHtml?: string }; className: string; color: string; answerVariables: Record<string, string> }) {
  return block.contentHtml
    ? <div className={className} style={{ color }} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(interpolateAnswerVariablesInHtml(block.contentHtml, answerVariables)) }} />
    : <p className={`whitespace-pre-line ${className}`} style={{ color }}>{interpolateAnswerVariables(block.content, answerVariables)}</p>;
}

function CanvasRichContent({ block, answerVariables }: { block: { content: string; contentHtml?: string }; answerVariables: Record<string, string> }) {
  return block.contentHtml
    ? <span dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(interpolateAnswerVariablesInHtml(block.contentHtml, answerVariables)) }} />
    : <>{interpolateAnswerVariables(block.content, answerVariables)}</>;
}

const ALERT_ICON_COMPONENTS = {
  info: Info,
  warning: TriangleAlert,
  danger: ShieldAlert,
  flag: Flag,
  success: CircleCheck,
  tip: Lightbulb,
} as const;

function CanvasAlertBlock({ block, answerVariables }: { block: QuizCanvasBlock; answerVariables: Record<string, string> }) {
  const backgroundColor = block.alertBackgroundColor ?? "#fffbeb";
  const Icon = ALERT_ICON_COMPONENTS[block.alertIcon ?? "warning"] ?? CircleAlert;
  const textColor = getAutoContrastColors(backgroundColor).textColor;
  return <div className="flex min-w-0 items-start gap-3 rounded-xl border border-black/10 px-4 py-3 text-left text-sm" style={{ backgroundColor, color: textColor }}><Icon className="mt-0.5 h-5 w-5 shrink-0" style={{ color: block.alertIconColor ?? textColor }} aria-hidden="true" /><div className="min-w-0 flex-1"><CanvasRichContent block={block} answerVariables={answerVariables} /></div></div>;
}

function CanvasTitleBlock({ block, className, answerVariables }: { block: { content: string; contentHtml?: string }; className: string; answerVariables: Record<string, string> }) {
  return block.contentHtml
    ? <h2 className={className} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(interpolateAnswerVariablesInHtml(block.contentHtml, answerVariables)) }} />
    : <h2 className={className}>{interpolateAnswerVariables(block.content, answerVariables)}</h2>;
}

function CanvasTableBlock({ block, theme, answerVariables }: { block: QuizCanvasBlock; theme: QuizThemeConfig; answerVariables: Record<string, string> }) {
  const cell = (text: string, html?: string) => html
    ? <span dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(interpolateAnswerVariablesInHtml(html, answerVariables)) }} />
    : interpolateAnswerVariables(text, answerVariables);
  return <div className="overflow-x-auto rounded-xl"><table className="w-full border-collapse text-left text-sm"><thead><tr>{(block.tableHeaders ?? []).map((text, index) => <th key={index} className="border px-3 py-2 font-semibold" style={{ borderColor: theme.borderColor, backgroundColor: theme.backgroundColor }}>{cell(text, block.tableHeadersHtml?.[index])}</th>)}</tr></thead><tbody>{(block.tableRows ?? []).map((row, rowIndex) => <tr key={rowIndex}>{row.map((text, columnIndex) => <td key={columnIndex} className="border px-3 py-2" style={{ borderColor: theme.borderColor }}>{cell(text, block.tableRowsHtml?.[rowIndex]?.[columnIndex])}</td>)}</tr>)}</tbody></table></div>;
}

function CanvasMarketingBlock({ block, theme, answerVariables }: { block: QuizCanvasBlock; theme: QuizThemeConfig; answerVariables: Record<string, string> }) {
  if (block.type === "offer") return <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center"><p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Oferta especial</p><p className="mt-2 text-lg font-semibold text-slate-800">{interpolateAnswerVariables(block.content, answerVariables)}</p>{(block.offerMode ?? "cash") !== "installments" && <div className="mt-3 flex flex-wrap items-baseline justify-center gap-3"><span className="text-3xl font-bold text-emerald-800">{interpolateAnswerVariables(block.offerPrice ?? "", answerVariables)}</span>{block.offerPreviousPrice && <span className="text-sm text-slate-500 line-through">{interpolateAnswerVariables(block.offerPreviousPrice, answerVariables)}</span>}</div>}{(block.offerMode === "installments" || block.offerMode === "both") && <p className="mt-3 text-xl font-bold text-emerald-800">{block.offerInstallmentCount ?? 12}x de {interpolateAnswerVariables(block.offerInstallmentPrice ?? "", answerVariables)}</p>}</section>;
  if (block.type === "contact") {
    const value = block.contactValue?.trim() ?? "";
    const digits = value.replace(/\D/g, "");
    const href = block.contactChannel === "whatsapp" ? (digits ? `https://wa.me/${digits}` : null)
      : block.contactChannel === "phone" ? (digits ? `tel:${digits}` : null)
        : block.contactChannel === "email" ? (value ? `mailto:${value}` : null)
          : sanitizeExternalUrl(value);
    return <section className="rounded-2xl border border-slate-200 bg-white p-5 text-center"><ContactRound className="mx-auto h-6 w-6" style={{ color: theme.buttonColor }} /><p className="mt-2 font-semibold text-slate-800">{interpolateAnswerVariables(block.content, answerVariables)}</p>{href ? <a href={href} target={block.contactChannel === "link" || block.contactChannel === "whatsapp" ? "_blank" : undefined} rel="noreferrer" className="mt-3 inline-flex items-center justify-center rounded-xl px-5 py-3 text-sm font-semibold text-white" style={{ backgroundColor: theme.buttonColor }}>{block.contactChannel === "whatsapp" ? "Chamar no WhatsApp" : block.contactChannel === "email" ? "Enviar e-mail" : block.contactChannel === "phone" ? "Ligar agora" : "Acessar contato"}</a> : <p className="mt-2 text-xs text-slate-500">Configure o canal de contato no editor.</p>}</section>;
  }
  if (block.type === "logo") return <div className="flex flex-col items-center gap-2">{block.imageUrl ? <QuizMedia url={block.imageUrl} alt={block.content || "Selo ou logotipo"} className="max-h-24 max-w-full object-contain" /> : null}{block.content && <p className="text-xs text-slate-500">{interpolateAnswerVariables(block.content, answerVariables)}</p>}</div>;
  return <section className="flex items-center gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-left"><BadgeCheck className="h-10 w-10 shrink-0 text-amber-600" /><div><p className="font-bold text-slate-800">{interpolateAnswerVariables(block.content, answerVariables)}</p><p className="mt-1 text-sm text-slate-600">{block.guaranteeDays ?? 7} dias de garantia</p></div></section>;
}

const PLAYER_BENEFIT_ICONS = { check: CircleCheck, star: Star, arrow: ArrowRight, heart: Heart, shield: ShieldCheck } as const;

function CanvasBenefitsBlock({ block, theme, answerVariables }: { block: QuizCanvasBlock; theme: QuizThemeConfig; answerVariables: Record<string, string> }) {
  const Icon = PLAYER_BENEFIT_ICONS[block.benefitIcon ?? "check"];
  return <ul className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 text-left">{block.content.split("\n").filter(Boolean).map((item, index) => <li key={index} className="flex items-center gap-3 text-sm text-slate-700"><Icon className="h-5 w-5 shrink-0" style={{ color: block.benefitColor ?? theme.buttonColor }} aria-hidden="true" />{interpolateAnswerVariables(item, answerVariables)}</li>)}</ul>;
}

function CanvasCountdownBlock({ block }: { block: QuizCanvasBlock }) {
  const [remaining, setRemaining] = React.useState(() => Math.max(0, block.countdownSeconds ?? 600));
  React.useEffect(() => {
    if (remaining <= 0) return;
    const interval = window.setInterval(() => setRemaining((current) => Math.max(0, current - 1)), 1000);
    return () => window.clearInterval(interval);
  }, [remaining > 0]);
  const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
  const seconds = String(remaining % 60).padStart(2, "0");
  return <section className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-center"><p className="text-sm font-semibold text-slate-700">{block.content}</p><p className="mt-2 font-mono text-3xl font-bold tabular-nums text-rose-700" role="timer">{minutes}:{seconds}</p></section>;
}

function TimedCanvasLoadingBlock({ block, color, onComplete }: { block: QuizCanvasBlock; color: string; onComplete: (id: string) => void }) {
  const [progress, setProgress] = React.useState(0);
  const duration = Math.max(1, Math.min(120, block.loadingDurationSeconds ?? 5));
  React.useEffect(() => {
    const startedAt = Date.now();
    const interval = window.setInterval(() => {
      const next = Math.min(100, Math.floor(((Date.now() - startedAt) / (duration * 1000)) * 100));
      setProgress(next);
      if (next >= 100) {
        window.clearInterval(interval);
        onComplete(block.id);
      }
    }, 50);
    return () => window.clearInterval(interval);
  }, [block.id, duration, onComplete]);
  if (progress >= 100 && block.hideAfterLoading) return null;
  return <BreakdownLoadingIndicator color={color} progress={progress} style={block.loadingIndicatorStyle} />;
}

function findPendingCanvasLoading(blocks: QuizCanvasBlock[], completed: Set<string>) {
  return blocks.findIndex((block) => block.type === "loading" && !completed.has(block.id));
}

function CanvasArguments({ block, theme, answerVariables }: { block: { content: string; contentHtml?: string; argumentColor?: string; argumentSymbol?: "check" | "star" | "arrow" | "plus" }; theme: { buttonColor: string; borderColor: string }; answerVariables: Record<string, string> }) {
  const color = block.argumentColor ?? theme.buttonColor;
  const symbol = block.argumentSymbol === "star" ? "★" : block.argumentSymbol === "arrow" ? "→" : block.argumentSymbol === "plus" ? "+" : "✓";
  return <ul className="space-y-2 text-left text-sm">{block.contentHtml ? <li className="rounded-xl border p-3" style={{ borderColor: color || theme.borderColor, color }}><span className="mr-2 font-bold">{symbol}</span><span dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(interpolateAnswerVariablesInHtml(block.contentHtml, answerVariables)) }} /></li> : block.content.split("\n").filter(Boolean).map((line, index) => <li key={index} className="rounded-xl border p-3" style={{ borderColor: color || theme.borderColor, color }}>{symbol} {interpolateAnswerVariables(line, answerVariables)}</li>)}</ul>;
}

function CanvasActionButton({ block, theme, answerVariables, onContinue }: { block: { id: string; content: string; contentHtml?: string; url?: string; buttonAction?: "link" | "continue"; buttonColor?: string; buttonTextColor?: string; buttonAlign?: "left" | "center" | "right"; buttonSize?: "small" | "medium" | "large"; buttonWidth?: "auto" | "wide" | "full"; buttonEmoji?: string }; theme: { buttonColor: string; buttonTextColor: string }; answerVariables: Record<string, string>; onContinue: () => void }) {
  const style = { backgroundColor: block.buttonColor ?? theme.buttonColor, color: block.buttonTextColor ?? theme.buttonTextColor };
  const alignment = block.buttonAlign === "left" ? "mr-auto" : block.buttonAlign === "right" ? "ml-auto" : "mx-auto";
  const size = block.buttonSize === "small" ? "min-h-9 px-3 py-2 text-xs" : block.buttonSize === "large" ? "min-h-14 px-7 py-4 text-base" : "min-h-12 px-5 py-3 text-sm";
  const width = block.buttonWidth === "full" ? "w-full" : block.buttonWidth === "wide" ? "w-3/4" : "w-fit";
  const className = `inline-flex items-center justify-center gap-2 rounded-xl ${width} ${size} font-semibold ${alignment}`;
  const label = interpolateAnswerVariables(block.content || (block.buttonAction === "continue" ? "Continuar" : "Saiba mais"), answerVariables);
  const content = <>{block.buttonEmoji && <span aria-hidden="true">{block.buttonEmoji}</span>}{block.contentHtml ? <span dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(interpolateAnswerVariablesInHtml(block.contentHtml, answerVariables)) }} /> : label}{block.buttonAction === "continue" && <ArrowRight className="h-4 w-4" />}</>;
  if (block.buttonAction === "continue") return <button type="button" onClick={onContinue} className={className} style={style}>{content}</button>;
  return /^https?:\/\//i.test(block.url ?? "") ? <a href={block.url} target="_blank" rel="noreferrer" className={className} style={style}>{content}</a> : <span className={`${className} opacity-60`} style={style}>{content}</span>;
}

export function QuizPlayer({
  snapshot,
  isPreview = false,
  isEmbed = false,
}: {
  snapshot: PublishedQuizSnapshot;
  isPreview?: boolean;
  isEmbed?: boolean;
}) {
  const { settings, questions } = snapshot;
  const savedTheme = snapshot.theme;
  const sessionKey = `quizpulse_session_${snapshot.quizId}`;
  const localCacheKey = `quizpulse_cache_${snapshot.quizId}`;
  const requiresExplicitConsent =
    settings.privacy.enabled && settings.privacy.requireConsent;
  const showStartScreen = settings.welcome.enabled || requiresExplicitConsent;
  const initialBreakdowns = settings.breakdowns.filter(
    (screen) => screen.afterQuestionId === null
  );
  const startWithBreakdowns = !showStartScreen && initialBreakdowns.length > 0;

  const [step, setStep] = React.useState<
    "welcome" | "question" | "breakdown" | "ending"
  >(
    showStartScreen
      ? "welcome"
      : startWithBreakdowns
        ? "breakdown"
        : "question"
  );
  const [activeBreakdowns, setActiveBreakdowns] = React.useState<
    QuizBreakdownScreen[]
  >(startWithBreakdowns ? initialBreakdowns : []);
  const [activeBreakdownIndex, setActiveBreakdownIndex] = React.useState(0);
  const [pendingBreakdownRoute, setPendingBreakdownRoute] =
    React.useState<BreakdownContinuation | null>(
      startWithBreakdowns
        ? {
            sourceIndex: -1,
            sourceQuestionId: null,
            nextQuestionId: questions[0]?.id ?? null,
          }
        : null
    );
  const [lastBreakdownRoute, setLastBreakdownRoute] =
    React.useState<BreakdownHistory | null>(null);
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<string, QuizAnswerValue>>({});
  const answerVariables = buildAnswerVariables(questions, answers);
  const [validationError, setValidationError] = React.useState<string | null>(null);

  const [consentChecked, setConsentChecked] = React.useState(
    !settings.privacy.enabled || !settings.privacy.requireConsent
  );
  const [consentError, setConsentError] = React.useState<string | null>(null);

  const [resumeToken, setResumeToken] = React.useState<string | null>(null);
  const [resumePrompt, setResumePrompt] = React.useState<{
    token: string;
    answeredCount: number;
    savedAnswers: Record<string, QuizAnswerValue>;
    savedPath: string[];
    resumeIndex: number;
  } | null>(null);

  const [questionPath, setQuestionPath] = React.useState<string[]>(
    questions[0] ? [questions[0].id] : []
  );
  const [reportResult, setReportResult] =
    React.useState<QuizReportResult | null>(null);
  const [completionError, setCompletionError] = React.useState<string | null>(
    null
  );
  const [sessionLimitError, setSessionLimitError] = React.useState<string | null>(null);

  const [saveStatus, setSaveStatus] = React.useState<AutoSaveStatus>("idle");
  const [completing, setCompleting] = React.useState(false);
  const [redirectCountdown, setRedirectCountdown] = React.useState<number | null>(
    null
  );

  const pendingQueueRef = React.useRef<Map<string, PendingAnswerPayload>>(new Map());
  const debounceTimersRef = React.useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );
  const autoAdvanceTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const creatingSessionRef = React.useRef<Promise<string | null> | null>(null);
  const viewRecordedRef = React.useRef(false);

  // Grava cache local temporário de segurança
  const persistLocalCache = React.useCallback(
    (nextAnswers: Record<string, QuizAnswerValue>) => {
      try {
        localStorage.setItem(localCacheKey, JSON.stringify(nextAnswers));
      } catch {
        // Ignora erro de quota
      }
    },
    [localCacheKey]
  );

  // Cria sessão no servidor capturando origem e UTMs
  const ensureServerSession = React.useCallback(
    async (
      consentGiven: boolean,
      forceNew = false
    ): Promise<string | null> => {
      if (isPreview) return null;
      if (!forceNew && resumeToken) return resumeToken;
      if (creatingSessionRef.current) {
        if (!forceNew) return creatingSessionRef.current;
        await creatingSessionRef.current;
      }

      const promise = (async () => {
        try {
          const urlParams = new URLSearchParams(window.location.search);
          const res = await fetch("/api/public/sessions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              quizId: snapshot.quizId,
              versionId: snapshot.versionId,
              totalQuestions: questions.length,
              consentGiven,
              utmSource: urlParams.get("utm_source"),
              utmMedium: urlParams.get("utm_medium"),
              utmCampaign: urlParams.get("utm_campaign"),
              utmTerm: urlParams.get("utm_term"),
              utmContent: urlParams.get("utm_content"),
              referrer: document.referrer || null,
            }),
          });
          if (!res.ok) {
            if (res.status === 402) {
              const data = await res.json().catch(() => null);
              setSessionLimitError(data?.error ?? "Este quiz atingiu o limite de respostas do plano.");
            }
            return null;
          }
          const data = await res.json();
          const stored: StoredSessionData = {
            sessionId: data.sessionId,
            resumeToken: data.resumeToken,
          };
          localStorage.setItem(sessionKey, JSON.stringify(stored));
          setResumeToken(data.resumeToken);
          return data.resumeToken as string;
        } catch {
          return null;
        } finally {
          creatingSessionRef.current = null;
        }
      })();

      creatingSessionRef.current = promise;
      return promise;
    },
    [isPreview, questions.length, resumeToken, sessionKey, snapshot.quizId, snapshot.versionId]
  );

  // Envia uma resposta com retentativa automática
  const sendAnswerToServer = React.useCallback(
    async (payload: PendingAnswerPayload, tokenOverride?: string | null) => {
      if (isPreview) return true;
      const activeToken =
        tokenOverride ?? resumeToken ?? (await ensureServerSession(consentChecked));
      if (!activeToken) {
        pendingQueueRef.current.set(payload.questionId, payload);
        setSaveStatus("offline");
        return false;
      }

      const delays = [0, 700, 1800];
      for (let attempt = 0; attempt < delays.length; attempt++) {
        if (delays[attempt] > 0) {
          await new Promise((r) => setTimeout(r, delays[attempt]));
        }
        try {
          const res = await fetch(`/api/public/sessions/${activeToken}/answers`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (res.ok) {
            pendingQueueRef.current.delete(payload.questionId);
            setSaveStatus(pendingQueueRef.current.size === 0 ? "saved" : "saving");
            return true;
          }
        } catch {
          // Tenta novamente
        }
      }

      pendingQueueRef.current.set(payload.questionId, payload);
      setSaveStatus(navigator.onLine ? "error" : "offline");
      return false;
    },
    [consentChecked, ensureServerSession, isPreview, resumeToken]
  );

  // Reenvia fila pendente ao reconectar
  const flushPendingQueue = React.useCallback(async () => {
    if (isPreview || pendingQueueRef.current.size === 0) return;
    setSaveStatus("saving");
    const items = Array.from(pendingQueueRef.current.values());
    for (const item of items) {
      await sendAnswerToServer(item);
    }
  }, [isPreview, sendAnswerToServer]);

  React.useEffect(() => {
    function handleOnline() {
      void flushPendingQueue();
    }
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [flushPendingQueue]);

  // Registra visualização + verifica sessão anterior para recuperação
  React.useEffect(() => {
    if (isPreview) return;

    if (!viewRecordedRef.current) {
      viewRecordedRef.current = true;
      void fetch(`/api/public/quizzes/${snapshot.slug}/view`, {
        method: "POST",
      }).catch(() => undefined);
    }

    let cancelled = false;

    async function initSession() {
      try {
        const rawStored = localStorage.getItem(sessionKey);
        if (rawStored) {
          const parsed = JSON.parse(rawStored) as StoredSessionData;
          if (parsed?.resumeToken) {
            const res = await fetch(`/api/public/sessions/${parsed.resumeToken}`);
            if (res.ok) {
              const data = await res.json();
              if (!cancelled && data.resumable) {
                setResumeToken(parsed.resumeToken);
                const savedMap: Record<string, QuizAnswerValue> = {};
                for (const row of data.answers ?? []) {
                  savedMap[row.question_id] = row.answer_value ?? {};
                }
                const savedPath = buildQuestionPath(questions, savedMap);
                const answeredCount = savedPath.filter((id) => savedMap[id]).length;
                const firstUnanswered = savedPath.findIndex((id) => !savedMap[id]);
                if (answeredCount > 0) {
                  setResumePrompt({
                    token: parsed.resumeToken,
                    answeredCount,
                    savedAnswers: savedMap,
                    savedPath,
                    resumeIndex:
                      firstUnanswered >= 0
                        ? firstUnanswered
                        : Math.max(savedPath.length - 1, 0),
                  });
                  return;
                }
                return;
              }
            }
            localStorage.removeItem(sessionKey);
          }
        }
      } catch {
        // Ignora erro ao ler sessão anterior
      }

      if (!cancelled) {
        await ensureServerSession(
          !settings.privacy.enabled || !settings.privacy.requireConsent
        );
      }
    }

    void initSession();

    return () => {
      cancelled = true;
    };
  }, [
    ensureServerSession,
    isPreview,
    questions,
    sessionKey,
    settings.privacy.enabled,
    settings.privacy.requireConsent,
    snapshot.slug,
  ]);

  function showBreakdownScreens(
    screens: QuizBreakdownScreen[],
    continuation: BreakdownContinuation
  ) {
    setActiveBreakdowns(screens);
    setActiveBreakdownIndex(0);
    setPendingBreakdownRoute(continuation);
    setStep("breakdown");
  }

  function handleResumeProgress() {
    if (!resumePrompt) return;
    setAnswers(resumePrompt.savedAnswers);
    setQuestionPath(resumePrompt.savedPath);
    persistLocalCache(resumePrompt.savedAnswers);
    setCurrentIndex(resumePrompt.resumeIndex);
    const previousQuestionId =
      resumePrompt.savedPath[resumePrompt.resumeIndex - 1] ?? null;
    const nextQuestionId =
      resumePrompt.savedPath[resumePrompt.resumeIndex] ?? null;
    const screens = settings.breakdowns.filter(
      (screen) => screen.afterQuestionId === previousQuestionId
    );
    if (screens.length > 0) {
      showBreakdownScreens(screens, {
        sourceIndex: resumePrompt.resumeIndex - 1,
        sourceQuestionId: previousQuestionId,
        nextQuestionId,
        ...(previousQuestionId
          ? { answer: resumePrompt.savedAnswers[previousQuestionId] }
          : {}),
      });
    } else {
      setStep("question");
    }
    setResumePrompt(null);
  }

  async function handleStartFresh() {
    setResumePrompt(null);
    setResumeToken(null);
    setAnswers({});
    setQuestionPath(questions[0] ? [questions[0].id] : []);
    setReportResult(null);
    localStorage.removeItem(sessionKey);
    localStorage.removeItem(localCacheKey);
    setCurrentIndex(0);
    setLastBreakdownRoute(null);
    setPendingBreakdownRoute(null);
    setActiveBreakdowns([]);
    if (!showStartScreen && initialBreakdowns.length > 0) {
      showBreakdownScreens(initialBreakdowns, {
        sourceIndex: -1,
        sourceQuestionId: null,
        nextQuestionId: questions[0]?.id ?? null,
      });
    } else {
      setStep(showStartScreen ? "welcome" : "question");
    }
    await ensureServerSession(consentChecked, true);
  }

  async function handleStartQuiz() {
    if (
      settings.privacy.enabled &&
      settings.privacy.requireConsent &&
      !consentChecked
    ) {
      setConsentError("Você precisa concordar com o termo antes de continuar.");
      return;
    }
    setConsentError(null);
    const token = await ensureServerSession(consentChecked);
    if (!token && !isPreview) return;
    if (token && consentChecked && !isPreview) {
      void fetch(`/api/public/sessions/${token}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "consent" }),
      }).catch(() => undefined);
    }
    if (initialBreakdowns.length > 0) {
      showBreakdownScreens(initialBreakdowns, {
        sourceIndex: -1,
        sourceQuestionId: null,
        nextQuestionId: questionPath[0] ?? null,
      });
    } else {
      setStep("question");
    }
  }

  const currentQuestion =
    questions.find((question) => question.id === questionPath[currentIndex]) ??
    null;
  const currentBreakdown = activeBreakdowns[activeBreakdownIndex] ?? null;
  const activeCardKey = `${step}:${currentQuestion?.id ?? ""}:${currentBreakdown?.id ?? ""}:${currentIndex}:${activeBreakdownIndex}`;
  const previousCardKey = React.useRef(activeCardKey);
  React.useEffect(() => {
    if (previousCardKey.current === activeCardKey) return;
    previousCardKey.current = activeCardKey;
    if (!window.matchMedia("(max-width: 639px)").matches) return;
    window.requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "instant" }));
  }, [activeCardKey]);
  const [breakdownLoadingProgress, setBreakdownLoadingProgress] = React.useState(0);
  const [completedCanvasLoadingIds, setCompletedCanvasLoadingIds] = React.useState<Set<string>>(() => new Set());
  const completeCanvasLoading = React.useCallback((id: string) => {
    setCompletedCanvasLoadingIds((current) => current.has(id) ? current : new Set(current).add(id));
  }, []);
  const welcomeCanvasBlocks = settings.welcome.canvasBlocks ?? [];
  const welcomePendingLoadingIndex = findPendingCanvasLoading(welcomeCanvasBlocks, completedCanvasLoadingIds);
  const breakdownCanvasBlocks = currentBreakdown?.canvasBlocks ?? [];
  const breakdownCanvasBottomBlocks = currentBreakdown?.canvasBottomBlocks ?? [];
  const breakdownPendingLoadingIndex = findPendingCanvasLoading(breakdownCanvasBlocks, completedCanvasLoadingIds);
  const questionCanvasBlocks = currentQuestion?.appearance_config.canvasBlocks ?? [];
  const questionBottomCanvasBlocks = currentQuestion?.appearance_config.questionBottomBlocks ?? [];
  const questionPendingLoadingIndex = findPendingCanvasLoading(questionCanvasBlocks, completedCanvasLoadingIds);
  const questionBottomPendingLoadingIndex = findPendingCanvasLoading(questionBottomCanvasBlocks, completedCanvasLoadingIds);
  React.useEffect(() => {
    setCompletedCanvasLoadingIds(new Set());
  }, [step, currentQuestion?.id, currentBreakdown?.id]);
  const breakdownLoadingDuration = Math.max(
    1,
    Math.min(120, currentBreakdown?.loadingDurationSeconds ?? 5)
  );

  React.useEffect(() => {
    if (step !== "breakdown" || !currentBreakdown?.showLoadingIndicator || (currentBreakdown.canvasBlocks ?? []).some((block) => block.type === "loading")) {
      setBreakdownLoadingProgress(100);
      return;
    }

    setBreakdownLoadingProgress(0);
    const startedAt = Date.now();
    const interval = window.setInterval(() => {
      const progress = Math.min(
        100,
        Math.floor(((Date.now() - startedAt) / (breakdownLoadingDuration * 1000)) * 100)
      );
      setBreakdownLoadingProgress(progress);
      if (progress >= 100) window.clearInterval(interval);
    }, 50);

    return () => window.clearInterval(interval);
  }, [breakdownLoadingDuration, currentBreakdown?.canvasBlocks, currentBreakdown?.id, currentBreakdown?.showLoadingIndicator, step]);

  const isBreakdownLoading = Boolean(
    currentBreakdown?.showLoadingIndicator && !(currentBreakdown.canvasBlocks ?? []).some((block) => block.type === "loading") && breakdownLoadingProgress < 100
  );

  function scheduleSave(
    question: QuizQuestion,
    nextVal: QuizAnswerValue,
    immediate: boolean,
    nextQuestionId: string | null
  ) {
    const answerText = formatAnswerText(question, nextVal);
    const payload: PendingAnswerPayload = {
      questionId: question.id,
      questionTitle: question.title,
      questionType: question.type,
      answerValue: nextVal,
      answerText,
      currentQuestionId: nextQuestionId,
    };

    const existingTimer = debounceTimersRef.current.get(question.id);
    if (existingTimer) {
      clearTimeout(existingTimer);
      debounceTimersRef.current.delete(question.id);
    }

    if (immediate) {
      setSaveStatus("saving");
      void sendAnswerToServer(payload);
    } else {
      setSaveStatus("saving");
      pendingQueueRef.current.set(question.id, payload);
      const timer = setTimeout(() => {
        debounceTimersRef.current.delete(question.id);
        void sendAnswerToServer(payload);
      }, 500);
      debounceTimersRef.current.set(question.id, timer);
    }
  }

  async function finishQuiz(
    finalQuestionId?: string,
    finalAnswer?: QuizAnswerValue
  ) {
    setCompleting(true);
    setCompletionError(null);
    try {
      // Garante que todos os debounces pendentes sejam enviados antes da conclusão
      for (const [qId, timer] of debounceTimersRef.current.entries()) {
        clearTimeout(timer);
        debounceTimersRef.current.delete(qId);
      }
      await flushPendingQueue();
      if (!isPreview && pendingQueueRef.current.size > 0) {
        throw new Error("Uma ou mais respostas ainda não foram salvas. Verifique a conexão e tente novamente.");
      }

      const lastQuestion =
        questions.find((question) => question.id === finalQuestionId) ??
        currentQuestion;
      const lastAnswer =
        finalAnswer ?? (lastQuestion ? answers[lastQuestion.id] : undefined);

      // Re-salva resposta atual imediatamente se existir
      if (lastQuestion && lastAnswer) {
        const saved = await sendAnswerToServer({
          questionId: lastQuestion.id,
          questionTitle: lastQuestion.title,
          questionType: lastQuestion.type,
          answerValue: lastAnswer,
          answerText: formatAnswerText(
            lastQuestion,
            lastAnswer
          ),
          currentQuestionId: null,
        });
        if (!saved) {
          throw new Error("Não foi possível salvar a última resposta.");
        }
      }

      if (!isPreview && resumeToken) {
        const response = await fetch(`/api/public/sessions/${resumeToken}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "complete" }),
        });
        if (!response.ok) {
          const result = await response.json().catch(() => null);
          throw new Error(
            typeof result?.error === "string"
              ? result.error
              : "Não foi possível concluir a sessão no servidor."
          );
        }
        const completion = await response.json();
        setReportResult(completion.reportSnapshot ?? null);
        localStorage.removeItem(sessionKey);
        localStorage.removeItem(localCacheKey);
      } else if (isPreview) {
        const activeQuestions = questionPath
          .slice(0, currentIndex + 1)
          .map((id) => questions.find((question) => question.id === id))
          .filter((question): question is QuizQuestion => Boolean(question));
        setReportResult(
          calculateQuizReport(activeQuestions, settings.report, answers)
        );
      } else if (settings.report.enabled) {
        throw new Error("A sessão ainda não foi salva. Verifique a conexão e tente novamente.");
      }

      setStep("ending");

      const validUrl = sanitizeExternalUrl(settings.ending.redirectUrl);
      if (settings.ending.autoRedirect && validUrl && !isPreview) {
        const delay = Math.max(0, settings.ending.redirectDelaySeconds);
        setRedirectCountdown(delay);
      }
    } catch (error) {
      setCompletionError(
        error instanceof Error
          ? error.message
          : "Não foi possível concluir o quiz. Tente novamente."
      );
    } finally {
      setCompleting(false);
    }
  }

  // Contagem regressiva e redirecionamento pós-salvamento
  React.useEffect(() => {
    if (step !== "ending" || redirectCountdown === null) return;
    const validUrl = sanitizeExternalUrl(settings.ending.redirectUrl);
    if (!validUrl) return;

    if (redirectCountdown <= 0) {
      window.location.href = validUrl;
      return;
    }

    const timer = setTimeout(() => {
      setRedirectCountdown((c) => (c !== null ? c - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [redirectCountdown, settings.ending.redirectUrl, step]);

  function shouldAutoAdvance(question: QuizQuestion): boolean {
    const override = question.behavior_config.autoAdvanceOverride ?? "inherit";
    if (override === "always") return true;
    if (override === "never") return false;
    return settings.autoAdvance;
  }

  function advanceFromIndex(idx: number, answer?: QuizAnswerValue) {
    const questionId = questionPath[idx];
    if (!questionId) return;
    const nextQuestionId = getNextQuestionId(questions, questionId, answer);
    setLastBreakdownRoute(null);
    const screens = settings.breakdowns.filter(
      (screen) => screen.afterQuestionId === questionId
    );
    if (screens.length > 0) {
      showBreakdownScreens(screens, {
        sourceIndex: idx,
        sourceQuestionId: questionId,
        nextQuestionId,
        ...(answer ? { answer } : {}),
      });
      return;
    }
    if (nextQuestionId) {
      setValidationError(null);
      setQuestionPath((path) => [
        ...path.slice(0, idx + 1),
        nextQuestionId,
      ]);
      setCurrentIndex(idx + 1);
    } else {
      void finishQuiz(questionId, answer);
    }
  }

  function handleContinueBreakdown() {
    if (activeBreakdownIndex < activeBreakdowns.length - 1) {
      setActiveBreakdownIndex((index) => index + 1);
      return;
    }

    const continuation = pendingBreakdownRoute;
    if (!continuation) return;
    if (continuation.sourceQuestionId) {
      setLastBreakdownRoute({
        ...continuation,
        screens: activeBreakdowns,
      });
    } else {
      setLastBreakdownRoute(null);
    }

    setPendingBreakdownRoute(null);
    setStep("question");
    const nextQuestionId = continuation.nextQuestionId;
    if (nextQuestionId) {
      setQuestionPath((path) => [
        ...path.slice(0, continuation.sourceIndex + 1),
        nextQuestionId,
      ]);
      setCurrentIndex(continuation.sourceIndex + 1);
    } else if (continuation.sourceQuestionId) {
      void finishQuiz(continuation.sourceQuestionId, continuation.answer);
    } else {
      setStep("ending");
    }
  }

  function handleSelectChoice(optionId: string, isMultiple: boolean) {
    if (!currentQuestion) return;
    setValidationError(null);

    const prevIds = answers[currentQuestion.id]?.selectedOptionIds ?? [];
    const nextIds = isMultiple
      ? prevIds.includes(optionId)
        ? prevIds.filter((x) => x !== optionId)
        : [...prevIds, optionId]
      : [optionId];

    const selectedLabels = nextIds
      .map(
        (id) => currentQuestion.options.find((o) => o.id === id)?.label ?? ""
      )
      .filter(Boolean);

    const nextVal: QuizAnswerValue = {
      selectedOptionIds: nextIds,
      selectedLabels,
    };

    const nextAnswers = { ...answers, [currentQuestion.id]: nextVal };
    setAnswers(nextAnswers);
    persistLocalCache(nextAnswers);

    const nextQId = getNextQuestionId(questions, currentQuestion.id, nextVal);
    scheduleSave(currentQuestion, nextVal, true, nextQId);

    if (!isMultiple && shouldAutoAdvance(currentQuestion)) {
      if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = setTimeout(() => {
        advanceFromIndex(currentIndex, nextVal);
      }, 260);
    }
  }

  function handleSelectRating(score: number) {
    if (!currentQuestion) return;
    setValidationError(null);

    const nextVal: QuizAnswerValue = { rating: score };
    const nextAnswers = { ...answers, [currentQuestion.id]: nextVal };
    setAnswers(nextAnswers);
    persistLocalCache(nextAnswers);

    const nextQId = getNextQuestionId(questions, currentQuestion.id, nextVal);
    scheduleSave(currentQuestion, nextVal, true, nextQId);

    if (shouldAutoAdvance(currentQuestion)) {
      if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = setTimeout(() => {
        advanceFromIndex(currentIndex, nextVal);
      }, 260);
    }
  }

  function handleTextChange(nextVal: QuizAnswerValue) {
    if (!currentQuestion) return;
    setValidationError(null);

    const nextAnswers = { ...answers, [currentQuestion.id]: nextVal };
    setAnswers(nextAnswers);
    persistLocalCache(nextAnswers);

    scheduleSave(
      currentQuestion,
      nextVal,
      false,
      getNextQuestionId(questions, currentQuestion.id, nextVal)
    );
  }

  async function handleNextClick() {
    if (!currentQuestion) return;
    const currentVal = answers[currentQuestion.id];
    const check = validateQuestionAnswer(currentQuestion, currentVal);
    if (!check.valid) {
      setValidationError(check.error ?? "Verifique sua resposta.");
      return;
    }

    if (currentVal) {
      const nextQId = getNextQuestionId(questions, currentQuestion.id, currentVal);
      scheduleSave(currentQuestion, currentVal, true, nextQId);
    }

    advanceFromIndex(currentIndex, currentVal);
  }

  function handleBackClick() {
    if (autoAdvanceTimerRef.current) clearTimeout(autoAdvanceTimerRef.current);
    setValidationError(null);
    if (currentIndex > 0) {
      const currentQuestionId = questionPath[currentIndex];
      if (
        lastBreakdownRoute &&
        lastBreakdownRoute.sourceIndex === currentIndex - 1 &&
        lastBreakdownRoute.nextQuestionId === currentQuestionId
      ) {
        setActiveBreakdowns(lastBreakdownRoute.screens);
        setActiveBreakdownIndex(lastBreakdownRoute.screens.length - 1);
        setPendingBreakdownRoute(lastBreakdownRoute);
        setStep("breakdown");
        return;
      }
      setCurrentIndex((i) => i - 1);
    } else if (showStartScreen) {
      setStep("welcome");
    }
  }

  const totalQuestions = Math.max(questions.length, 1);
  const progressPct = Math.round(
    (Math.min(currentIndex + 1, totalQuestions) / totalQuestions) * 100
  );

  const validRedirectUrl = sanitizeExternalUrl(settings.ending.redirectUrl);
  const hideCurrentContentCard =
    (step === "question" && currentQuestion?.appearance_config.hideContentCard) ||
    (step === "breakdown" && currentBreakdown?.hideContentCard) ||
    (step === "welcome" && settings.welcome.hideContentCard) ||
    (step === "ending" && settings.ending.hideContentCard) ||
    false;
  const theme = savedTheme.autoTextContrast
    ? {
        ...savedTheme,
        ...getAutoContrastColors(hideCurrentContentCard ? savedTheme.backgroundColor : savedTheme.surfaceColor),
      }
    : savedTheme;
  const textSizes = getTextSizeClasses(theme.textSize);
  const spacingClass = getSpacingClass(theme.spacing);
  const cardRadius = getCardRadiusPx(theme.borderRadius);
  const btnRadius = getBorderRadiusPx(theme.borderRadius);
  const contentGapClass = theme.spacing === "compact"
    ? "space-y-3"
    : theme.spacing === "spacious"
      ? "space-y-6"
      : "space-y-4";

  if (sessionLimitError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f7] px-4 text-[#1d1d1f]">
        <section className="max-w-md rounded-3xl bg-white p-8 text-center shadow-sm">
          <h1 className="text-2xl font-semibold tracking-tight">Quiz temporariamente indisponível</h1>
          <p className="mt-3 text-sm leading-6 text-[#6e6e73]">{sessionLimitError}</p>
          <a href="/planos" className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-[#1d1d1f] px-5 text-sm font-semibold text-white">Ver planos</a>
        </section>
      </div>
    );
  }

  return (
    <div
      className={`${
        isEmbed ? "min-h-screen" : "min-h-screen"
      } flex flex-col transition-colors`}
      style={{
        backgroundColor: theme.backgroundColor,
        color: theme.textColor,
        fontFamily: getFontFamilyCss(theme.fontFamily),
      }}
    >
      <TrackingPixels
        quizId={snapshot.quizId}
        config={settings.tracking}
        active={
          !settings.privacy.enabled ||
          !settings.privacy.requireConsent ||
          consentChecked
        }
        completed={step === "ending"}
        isPreview={isPreview}
      />

      {isPreview && (
        <div className="bg-amber-500 px-4 py-1.5 text-center text-xs font-semibold text-slate-950">
          Modo Pré-visualização (rascunho) — respostas não são gravadas
        </div>
      )}

      {/* Capa superior opcional */}
      {theme.coverImageUrl && (
        <div className="h-32 sm:h-44 w-full overflow-hidden">
          <QuizMedia url={theme.coverImageUrl} alt={snapshot.title} className="h-full w-full object-cover" />
        </div>
      )}

      {/* Barra de progresso superior + indicador discreto */}
      {step === "question" && (
        <div className="mx-auto w-full max-w-2xl px-4 pt-5 flex items-center justify-between gap-4">
          <div className="flex-1">
            {theme.progressStyle === "bar" && (
              <div className="h-2 w-full rounded-full bg-black/10 overflow-hidden">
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
              <span
                className="text-xs font-semibold"
                style={{ color: theme.mutedTextColor }}
              >
                {progressPct}% concluído
              </span>
            )}
            {theme.progressStyle === "steps" && (
              <span
                className="text-xs font-semibold"
                style={{ color: theme.mutedTextColor }}
              >
                Etapa {currentIndex + 1}
              </span>
            )}
          </div>
          <SaveIndicator status={saveStatus} />
        </div>
      )}

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:px-6 sm:py-10">
        <div className="w-full max-w-2xl">
          {theme.logoUrl && (
            <div className="mb-5 flex justify-center">
              <QuizMedia url={theme.logoUrl} alt="Logo" className="h-11 w-auto object-contain" />
            </div>
          )}

          {/* Banner de recuperação de sessão */}
          {resumePrompt && (
            <div
              className="mb-4 rounded-2xl border p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              style={{
                backgroundColor: theme.surfaceColor,
                borderColor: theme.buttonColor,
              }}
            >
              <div>
                <p className="text-sm font-bold">
                  Deseja continuar de onde parou?
                </p>
                <p className="text-xs mt-0.5" style={{ color: theme.mutedTextColor }}>
                  Encontramos {resumePrompt.answeredCount} resposta(s) salva(s)
                  neste navegador.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleStartFresh}
                  className="inline-flex items-center gap-1 rounded-xl border px-3 py-2 text-xs font-medium cursor-pointer"
                  style={{ borderColor: theme.borderColor }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Recomeçar
                </button>
                <button
                  type="button"
                  onClick={handleResumeProgress}
                  className="inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer"
                  style={{
                    backgroundColor: theme.buttonColor,
                    color: theme.buttonTextColor,
                  }}
                >
                  <Play className="h-3.5 w-3.5" />
                  Continuar
                </button>
              </div>
            </div>
          )}

          <div
            className={`w-full ${hideCurrentContentCard ? `${contentGapClass} py-4 sm:py-6` : `shadow-md ${spacingClass}`}`}
            style={{
              backgroundColor: hideCurrentContentCard ? "transparent" : theme.surfaceColor,
              borderRadius: hideCurrentContentCard ? 0 : cardRadius,
              borderWidth: hideCurrentContentCard ? 0 : `${theme.borderWidth}px`,
              borderStyle: hideCurrentContentCard ? "none" : "solid",
              borderColor: hideCurrentContentCard ? "transparent" : theme.borderColor,
            }}
          >
            <AnimatePresence mode="wait">
              {step === "welcome" && (
                <motion.div
                  key="welcome"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="text-center space-y-5"
                >
                  {!settings.welcome.canvasBlocks?.some((block) => block.type === "button") && settings.welcome.buttonPosition === "before_content" && <div className="pt-1"><button type="button" onClick={handleStartQuiz} className="inline-flex items-center justify-center gap-2 px-7 py-3.5 text-base font-semibold shadow-sm transition-transform active:scale-98 cursor-pointer" style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderRadius: btnRadius }}>{settings.welcome.buttonText || "Começar"}<ArrowRight className="h-4 w-4" /></button></div>}
                  {settings.welcome.enabled ? (
                    <>
                      {Array.isArray(settings.welcome.canvasBlocks) ? welcomeCanvasBlocks.map((block, blockIndex) => {
                        if (welcomePendingLoadingIndex >= 0 && blockIndex > welcomePendingLoadingIndex) return null;
                        if (block.type === "loading") return <TimedCanvasLoadingBlock key={block.id} block={block} color={theme.buttonColor} onComplete={completeCanvasLoading} />;
                        if (block.type === "columns") return <CanvasColumns key={block.id} layout={block.columnsLayout} mutedTextColor={theme.mutedTextColor} transformText={(text) => interpolateAnswerVariables(text, answerVariables)} />;
                        if (block.type === "title") return <h1 key={block.id} className={`whitespace-pre-wrap break-words [overflow-wrap:anywhere] font-bold leading-tight ${textSizes.title}`} dangerouslySetInnerHTML={{ __html: block.contentHtml ? sanitizeQuestionTitleHtml(interpolateAnswerVariablesInHtml(block.contentHtml, answerVariables)) : sanitizeQuestionTitleHtml(interpolateAnswerVariables(block.content, answerVariables)) }} />;
                        if (block.type === "text") return <CanvasTextBlock key={block.id} block={block} className={textSizes.description} color={theme.mutedTextColor} answerVariables={answerVariables} />;
                        if (block.type === "image") return block.imageUrl ? <QuizMedia key={block.id} url={block.imageUrl} alt={block.content || "Imagem do quiz"} className={`mx-auto w-full rounded-xl object-cover ${block.imageMinimized ? "max-h-28" : "max-h-56"}`} autoPlay /> : null;
                        if (block.type === "video") return block.content ? <QuizMedia key={block.id} url={block.content} alt="Vídeo do quiz" className="mx-auto aspect-video w-full rounded-xl bg-black object-contain" /> : null;
                        if (block.type === "audio") return block.content ? <audio key={block.id} controls src={block.content} className="w-full" /> : null;
                        if (block.type === "button") {
                          return <CanvasActionButton key={block.id} block={block} theme={theme} answerVariables={answerVariables} onContinue={handleStartQuiz} />;
                        }
                        if (block.type === "divider") return <hr key={block.id} className="border-slate-200" style={{ marginBlock: `${block.dividerSpacing ?? 24}px` }} />;
                        if (block.type === "alert") return <CanvasAlertBlock key={block.id} block={block} answerVariables={answerVariables} />;
                        if (block.type === "arguments") return <CanvasArguments key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                        if (block.type === "testimonial") return <blockquote key={block.id} className="rounded-2xl bg-slate-50 p-5 text-left text-sm italic text-slate-700"><CanvasRichContent block={block} answerVariables={answerVariables} /></blockquote>;
                        if (block.type === "faq") return <div key={block.id} className="rounded-xl border p-4 text-left text-sm" style={{ borderColor: theme.borderColor }}>{block.contentHtml ? <CanvasRichContent block={block} answerVariables={answerVariables} /> : <><p className="font-semibold">{interpolateAnswerVariables(block.content.split("\n")[0], answerVariables)}</p><p className="mt-2" style={{ color: theme.mutedTextColor }}>{interpolateAnswerVariables(block.content.split("\n").slice(1).join(" "), answerVariables)}</p></>}</div>;
                        if (block.type === "offer" || block.type === "contact" || block.type === "logo" || block.type === "guarantee") return <CanvasMarketingBlock key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                        if (block.type === "benefits") return <CanvasBenefitsBlock key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                        if (block.type === "countdown") return <CanvasCountdownBlock key={block.id} block={block} />;
                        return <CanvasTableBlock key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                      }) : getWelcomeContentOrder(settings.welcome).map((key) => {
                        if (key === "image") return settings.welcome.imageUrl ? <QuizMedia key={key} url={settings.welcome.imageUrl} alt={settings.welcome.title} className="mx-auto max-h-56 rounded-xl object-cover" autoPlay /> : null;
                        if (key === "title") return settings.welcome.titleHtml ? (
                          <h1 key={key} className={`break-words [overflow-wrap:anywhere] font-bold leading-tight ${textSizes.title}`} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(interpolateAnswerVariablesInHtml(settings.welcome.titleHtml, answerVariables)) }} />
                        ) : (
                          <h1 key={key} className={`whitespace-pre-wrap break-words [overflow-wrap:anywhere] font-bold leading-tight ${textSizes.title}`}>{interpolateAnswerVariables(settings.welcome.title, answerVariables)}</h1>
                        );
                        if (key === "description") return settings.welcome.descriptionHtml ? (
                          <div key={key} className={textSizes.description} style={{ color: theme.mutedTextColor }} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(interpolateAnswerVariablesInHtml(settings.welcome.descriptionHtml, answerVariables)) }} />
                        ) : (
                          <p key={key} className={textSizes.description} style={{ color: theme.mutedTextColor }}>{interpolateAnswerVariables(settings.welcome.description, answerVariables)}</p>
                        );
                        if (key.startsWith("extra-image:")) {
                          const item = settings.welcome.extraImages?.find((extra) => `extra-image:${extra.id}` === key);
                          return item?.imageUrl ? <QuizMedia key={key} url={item.imageUrl} alt="Imagem adicional" className="mx-auto max-h-56 rounded-xl object-cover" autoPlay /> : null;
                        }
                        if (key.startsWith("text:")) {
                          const item = settings.welcome.extraTexts?.find((extra) => `text:${extra.id}` === key);
                          if (!item?.text) return null;
                          return item.html ? <div key={key} className={textSizes.description} style={{ color: theme.mutedTextColor }} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(interpolateAnswerVariablesInHtml(item.html, answerVariables)) }} /> : <p key={key} className={`whitespace-pre-line ${textSizes.description}`} style={{ color: theme.mutedTextColor }}>{interpolateAnswerVariables(item.text, answerVariables)}</p>;
                        }
                        const block = settings.welcome.columnBlocks?.find((item) => `columns:${item.id}` === key);
                        return block ? <QuizContentColumns key={key} block={block} mutedTextColor={theme.mutedTextColor} textClassName={textSizes.description} transformText={(text) => interpolateAnswerVariables(text, answerVariables)} autoPlayVideos /> : null;
                      })}
                      {settings.welcome.showQuestionCount && (
                        <p
                          className="text-xs font-medium"
                          style={{ color: theme.mutedTextColor }}
                        >
                          {questions.length}{" "}
                          {questions.length === 1 ? "pergunta" : "perguntas"} ·
                          Respostas salvas automaticamente
                        </p>
                      )}
                    </>
                  ) : (
                    <h1 className={`whitespace-pre-wrap break-words [overflow-wrap:anywhere] font-bold leading-tight ${textSizes.title}`}>
                      Antes de começar
                    </h1>
                  )}

                  {settings.privacy.enabled && (
                    <div
                      className="rounded-xl border p-3.5 text-left text-xs space-y-2"
                      style={{ borderColor: theme.borderColor }}
                    >
                      <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={consentChecked}
                          onChange={(e) => {
                            setConsentChecked(e.target.checked);
                            setConsentError(null);
                          }}
                          className="mt-0.5 h-4 w-4 rounded accent-blue-600 shrink-0"
                        />
                        <span style={{ color: theme.mutedTextColor }}>
                          {settings.privacy.consentText}{" "}
                          {settings.privacy.privacyPolicyUrl && (
                            <a
                              href={settings.privacy.privacyPolicyUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="underline font-medium"
                              style={{ color: theme.buttonColor }}
                            >
                              Política de Privacidade
                            </a>
                          )}
                        </span>
                      </label>
                      {consentError && (
                        <p className="text-rose-600 font-medium">{consentError}</p>
                      )}
                    </div>
                  )}

                  {welcomePendingLoadingIndex < 0 && !settings.welcome.canvasBlocks?.some((block) => block.type === "button") && settings.welcome.buttonPosition !== "before_content" && <div className="pt-1">
                    <button
                      type="button"
                      onClick={handleStartQuiz}
                      className="inline-flex items-center justify-center gap-2 px-7 py-3.5 text-base font-semibold shadow-sm transition-transform active:scale-98 cursor-pointer"
                      style={{
                        backgroundColor: theme.buttonColor,
                        color: theme.buttonTextColor,
                        borderRadius: btnRadius,
                      }}
                    >
                      {settings.welcome.buttonText || "Começar"}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>}
                </motion.div>
              )}

              {step === "breakdown" && currentBreakdown && (
                <motion.div
                  key={currentBreakdown.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-5 text-center"
                >
                  <AnimatePresence initial={false}>
                    {currentBreakdown.showLoadingIndicator && !breakdownCanvasBlocks.some((block) => block.type === "loading") &&
                      (isBreakdownLoading || (currentBreakdown.showProgressBar ?? true)) && (
                        <motion.div
                          key="breakdown-loading-indicator"
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -3 }}
                          transition={{ duration: 0.35, ease: "easeOut" }}
                        >
                          <BreakdownLoadingIndicator
                            color={theme.buttonColor}
                            progress={breakdownLoadingProgress}
                            style={currentBreakdown.loadingIndicatorStyle}
                          />
                        </motion.div>
                      )}
                  </AnimatePresence>
                  <AnimatePresence initial={false}>
                    {!isBreakdownLoading && (
                      <motion.div
                        key="breakdown-content"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -3 }}
                        transition={{ duration: 0.45, ease: "easeOut" }}
                        className="space-y-5"
                      >
                    {!([...breakdownCanvasBlocks, ...breakdownCanvasBottomBlocks].some((block) => block.type === "button")) && currentBreakdown.buttonPosition === "before_content" && <button type="button" onClick={handleContinueBreakdown} className="inline-flex items-center justify-center gap-2 px-7 py-3.5 text-base font-semibold shadow-sm transition-transform active:scale-98 cursor-pointer" style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor, borderRadius: btnRadius }}>{currentBreakdown.buttonText || "Continuar"}<ArrowRight className="h-4 w-4" /></button>}
                    {breakdownCanvasBlocks.map((block, blockIndex) => {
                      if (breakdownPendingLoadingIndex >= 0 && blockIndex > breakdownPendingLoadingIndex) return null;
                      if (block.type === "loading") return <TimedCanvasLoadingBlock key={block.id} block={block} color={theme.buttonColor} onComplete={completeCanvasLoading} />;
                      if (block.type === "columns") return <CanvasColumns key={block.id} layout={block.columnsLayout} mutedTextColor={theme.mutedTextColor} transformText={(text) => interpolateAnswerVariables(text, answerVariables)} />;
                      if (block.type === "title") return <CanvasTitleBlock key={block.id} block={block} className={`break-words font-bold ${textSizes.title}`} answerVariables={answerVariables} />;
                      if (block.type === "text") return <CanvasTextBlock key={block.id} block={block} className={textSizes.description} color={theme.mutedTextColor} answerVariables={answerVariables} />;
                      if (block.type === "image") return block.imageUrl ? <QuizMedia key={block.id} url={block.imageUrl} alt={block.content || "Imagem"} className={`mx-auto w-full rounded-xl object-cover ${block.imageMinimized ? "max-h-28" : "max-h-72"}`} /> : null;
                      if (block.type === "video") return block.content ? <QuizMedia key={block.id} url={block.content} alt="Vídeo" className="mx-auto aspect-video w-full rounded-xl bg-black object-contain" /> : null;
                      if (block.type === "audio") return block.content ? <audio key={block.id} controls src={block.content} className="w-full" /> : null;
                      if (block.type === "button") {
                        return <CanvasActionButton key={block.id} block={block} theme={theme} answerVariables={answerVariables} onContinue={handleContinueBreakdown} />;
                      }
                      if (block.type === "divider") return <hr key={block.id} className="border-slate-200" style={{ marginBlock: `${block.dividerSpacing ?? 24}px` }} />;
                      if (block.type === "alert") return <CanvasAlertBlock key={block.id} block={block} answerVariables={answerVariables} />;
                      if (block.type === "arguments") return <CanvasArguments key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                      if (block.type === "testimonial") return <blockquote key={block.id} className="rounded-2xl bg-slate-50 p-5 text-left text-sm italic text-slate-700"><CanvasRichContent block={block} answerVariables={answerVariables} /></blockquote>;
                      if (block.type === "faq") return <div key={block.id} className="rounded-xl border p-4 text-left text-sm" style={{ borderColor: theme.borderColor }}>{block.contentHtml ? <CanvasRichContent block={block} answerVariables={answerVariables} /> : <><p className="font-semibold">{interpolateAnswerVariables(block.content.split("\n")[0], answerVariables)}</p><p className="mt-2" style={{ color: theme.mutedTextColor }}>{interpolateAnswerVariables(block.content.split("\n").slice(1).join(" "), answerVariables)}</p></>}</div>;
                      if (block.type === "offer" || block.type === "contact" || block.type === "logo" || block.type === "guarantee") return <CanvasMarketingBlock key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                      if (block.type === "benefits") return <CanvasBenefitsBlock key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                      if (block.type === "countdown") return <CanvasCountdownBlock key={block.id} block={block} />;
                      return <CanvasTableBlock key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                    })}
                    {(breakdownPendingLoadingIndex >= 0 ? [] : getBreakdownContentOrder(currentBreakdown)).map((key) => {
                    if (key === "title") {
                      if (!currentBreakdown.titleHtml && !currentBreakdown.title.trim()) return null;
                      return <h1 key={key} className={`whitespace-pre-wrap break-words [overflow-wrap:anywhere] font-bold leading-tight ${textSizes.title}`} style={{ color: currentBreakdown.titleColor ?? theme.textColor }}>
                        {currentBreakdown.titleHtml ? (
                          <span dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(interpolateAnswerVariablesInHtml(currentBreakdown.titleHtml, answerVariables)) }} />
                        ) : interpolateAnswerVariables(currentBreakdown.title, answerVariables)}
                      </h1>;
                    }
                    if (key.startsWith("columns:")) {
                      const block = currentBreakdown.columnBlocks?.find((item) => `columns:${item.id}` === key);
                      return block ? <QuizContentColumns key={key} block={block} mutedTextColor={theme.mutedTextColor} textClassName={textSizes.description} transformText={(text) => interpolateAnswerVariables(text, answerVariables)} autoPlayVideos /> : null;
                    }
                    if (key === "image") return currentBreakdown.imageUrl ? (
                      <QuizMedia key={key} url={currentBreakdown.imageUrl} alt={currentBreakdown.title || "Breaking down"} className="mx-auto max-h-72 w-full rounded-xl object-cover" autoPlay />
                    ) : null;
                    if (key === "description") return (currentBreakdown.description || currentBreakdown.descriptionHtml) ? (
                      <p key={key} className={`whitespace-pre-line ${textSizes.description}`} style={{ color: currentBreakdown.descriptionColor ?? theme.mutedTextColor }}>
                        {currentBreakdown.descriptionHtml ? (
                          <span dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(interpolateAnswerVariablesInHtml(currentBreakdown.descriptionHtml, answerVariables)) }} />
                        ) : interpolateAnswerVariables(currentBreakdown.description, answerVariables)}
                      </p>
                    ) : null;
                    if (key.startsWith("extra-image:")) {
                      const image = currentBreakdown.extraImages?.find((extra) => `extra-image:${extra.id}` === key);
                      return image?.imageUrl ? <QuizMedia key={key} url={image.imageUrl} alt="Imagem adicional" className="mx-auto max-h-72 w-full rounded-xl object-cover" autoPlay /> : null;
                    }
                    const item = currentBreakdown.extraTexts?.find((extra) => `text:${extra.id}` === key);
                    if (!item?.text) return null;
                    return item.html ? (
                      <div key={key} className={`whitespace-pre-line ${textSizes.description}`} style={{ color: theme.mutedTextColor }} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(interpolateAnswerVariablesInHtml(item.html, answerVariables)) }} />
                    ) : (
                      <p key={key} className={`whitespace-pre-line ${textSizes.description}`} style={{ color: theme.mutedTextColor }}>{interpolateAnswerVariables(item.text, answerVariables)}</p>
                    );
                    })}
                    {breakdownPendingLoadingIndex < 0 && !([...breakdownCanvasBlocks, ...breakdownCanvasBottomBlocks].some((block) => block.type === "button")) && currentBreakdown.buttonPosition !== "before_content" && <button
                    type="button"
                    onClick={handleContinueBreakdown}
                    className="inline-flex items-center justify-center gap-2 px-7 py-3.5 text-base font-semibold shadow-sm transition-transform active:scale-98 cursor-pointer"
                    style={{
                      backgroundColor: theme.buttonColor,
                      color: theme.buttonTextColor,
                      borderRadius: btnRadius,
                    }}
                  >
                    {currentBreakdown.buttonText || "Continuar"}
                    <ArrowRight className="h-4 w-4" />
                  </button>}
                    {breakdownPendingLoadingIndex < 0 && breakdownCanvasBottomBlocks.map((block) => {
                      if (block.type === "title") return <CanvasTitleBlock key={block.id} block={block} className={`break-words font-bold ${textSizes.title}`} answerVariables={answerVariables} />;
                      if (block.type === "text") return <CanvasTextBlock key={block.id} block={block} className={textSizes.description} color={theme.mutedTextColor} answerVariables={answerVariables} />;
                      if (block.type === "image") return block.imageUrl ? <QuizMedia key={block.id} url={block.imageUrl} alt={block.content || "Imagem"} className={`mx-auto w-full rounded-xl object-cover ${block.imageMinimized ? "max-h-28" : "max-h-72"}`} /> : null;
                      if (block.type === "video") return block.content ? <QuizMedia key={block.id} url={block.content} alt="Vídeo" className="mx-auto aspect-video w-full rounded-xl bg-black object-contain" /> : null;
                      if (block.type === "audio") return block.content ? <audio key={block.id} controls src={block.content} className="w-full" /> : null;
                      if (block.type === "button") return <CanvasActionButton key={block.id} block={block} theme={theme} answerVariables={answerVariables} onContinue={handleContinueBreakdown} />;
                      if (block.type === "divider") return <hr key={block.id} className="border-slate-200" style={{ marginBlock: `${block.dividerSpacing ?? 24}px` }} />;
                      if (block.type === "alert") return <CanvasAlertBlock key={block.id} block={block} answerVariables={answerVariables} />;
                      if (block.type === "arguments") return <CanvasArguments key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                      if (block.type === "testimonial") return <blockquote key={block.id} className="rounded-2xl bg-slate-50 p-5 text-left text-sm italic text-slate-700"><CanvasRichContent block={block} answerVariables={answerVariables} /></blockquote>;
                      if (block.type === "faq") return <div key={block.id} className="rounded-xl border p-4 text-left text-sm" style={{ borderColor: theme.borderColor }}>{block.contentHtml ? <CanvasRichContent block={block} answerVariables={answerVariables} /> : <><p className="font-semibold">{interpolateAnswerVariables(block.content.split("\n")[0], answerVariables)}</p><p className="mt-2" style={{ color: theme.mutedTextColor }}>{interpolateAnswerVariables(block.content.split("\n").slice(1).join(" "), answerVariables)}</p></>}</div>;
                      if (block.type === "columns") return <CanvasColumns key={block.id} layout={block.columnsLayout} mutedTextColor={theme.mutedTextColor} transformText={(text) => interpolateAnswerVariables(text, answerVariables)} />;
                      if (block.type === "offer" || block.type === "contact" || block.type === "logo" || block.type === "guarantee") return <CanvasMarketingBlock key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                      if (block.type === "benefits") return <CanvasBenefitsBlock key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                      if (block.type === "countdown") return <CanvasCountdownBlock key={block.id} block={block} />;
                      return <CanvasTableBlock key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                    })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              )}

              {step === "question" && currentQuestion && (
                <motion.div
                  key={currentQuestion.id}
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-6"
                >
                  {completionError && (
                    <p
                      role="alert"
                      className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
                    >
                      {completionError}
                    </p>
                  )}
                  {questionCanvasBlocks.map((block, blockIndex) => {
                    if (questionPendingLoadingIndex >= 0 && blockIndex > questionPendingLoadingIndex) return null;
                    if (block.type === "loading") return <TimedCanvasLoadingBlock key={block.id} block={block} color={theme.buttonColor} onComplete={completeCanvasLoading} />;
                    if (block.type === "columns") return <CanvasColumns key={block.id} layout={block.columnsLayout} mutedTextColor={theme.mutedTextColor} transformText={(text) => interpolateAnswerVariables(text, answerVariables)} />;
                    if (block.type === "title") return <CanvasTitleBlock key={block.id} block={block} className={`break-words font-bold ${textSizes.title}`} answerVariables={answerVariables} />;
                    if (block.type === "text") return <CanvasTextBlock key={block.id} block={block} className={textSizes.description} color={theme.mutedTextColor} answerVariables={answerVariables} />;
                    if (block.type === "image") return block.imageUrl ? <QuizMedia key={block.id} url={block.imageUrl} alt={block.content || "Imagem"} className={`mx-auto w-full rounded-xl object-cover ${block.imageMinimized ? "max-h-28" : "max-h-72"}`} /> : null;
                    if (block.type === "video") return block.content ? <QuizMedia key={block.id} url={block.content} alt="Vídeo" className="mx-auto aspect-video w-full rounded-xl bg-black object-contain" /> : null;
                    if (block.type === "audio") return block.content ? <audio key={block.id} controls src={block.content} className="w-full" /> : null;
                    if (block.type === "button") {
                      return <CanvasActionButton key={block.id} block={block} theme={theme} answerVariables={answerVariables} onContinue={() => void handleNextClick()} />;
                    }
                    if (block.type === "divider") return <hr key={block.id} className="border-slate-200" style={{ marginBlock: `${block.dividerSpacing ?? 24}px` }} />;
                    if (block.type === "alert") return <CanvasAlertBlock key={block.id} block={block} answerVariables={answerVariables} />;
                    if (block.type === "arguments") return <CanvasArguments key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                    if (block.type === "testimonial") return <blockquote key={block.id} className="rounded-2xl bg-slate-50 p-5 text-left text-sm italic text-slate-700"><CanvasRichContent block={block} answerVariables={answerVariables} /></blockquote>;
                    if (block.type === "faq") return <div key={block.id} className="rounded-xl border p-4 text-left text-sm" style={{ borderColor: theme.borderColor }}>{block.contentHtml ? <CanvasRichContent block={block} answerVariables={answerVariables} /> : <><p className="font-semibold">{interpolateAnswerVariables(block.content.split("\n")[0], answerVariables)}</p><p className="mt-2" style={{ color: theme.mutedTextColor }}>{interpolateAnswerVariables(block.content.split("\n").slice(1).join(" "), answerVariables)}</p></>}</div>;
                    if (block.type === "offer" || block.type === "contact" || block.type === "logo" || block.type === "guarantee") return <CanvasMarketingBlock key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                    if (block.type === "benefits") return <CanvasBenefitsBlock key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                    if (block.type === "countdown") return <CanvasCountdownBlock key={block.id} block={block} />;
                    return <CanvasTableBlock key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                  })}
                    {questionPendingLoadingIndex < 0 && !([...currentQuestion.appearance_config.canvasBlocks ?? [], ...currentQuestion.appearance_config.questionBottomBlocks ?? []].some((block) => block.type === "button")) && currentQuestion.appearance_config.buttonPosition === "before_question" && <div className="flex justify-end"><button type="button" disabled={completing} onClick={() => void handleNextClick()} className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold shadow-sm transition-transform active:scale-98 disabled:opacity-60 cursor-pointer ${currentQuestion.appearance_config.buttonWidth === "full" ? "w-full" : currentQuestion.appearance_config.buttonWidth === "wide" ? "w-3/4" : "w-fit"} ${currentQuestion.appearance_config.buttonSize === "small" ? "min-h-9 px-4 py-2 text-xs" : currentQuestion.appearance_config.buttonSize === "large" ? "min-h-14 px-7 py-4 text-base" : "min-h-12 px-6 py-3 text-sm"}`} style={{ backgroundColor: currentQuestion.appearance_config.buttonColor ?? theme.buttonColor, color: currentQuestion.appearance_config.buttonTextColor ?? theme.buttonTextColor, borderRadius: btnRadius }}>{completing ? "Finalizando..." : currentQuestion.appearance_config.buttonText || "Continuar"}<ArrowRight className="h-4 w-4" /></button></div>}
                  {questionPendingLoadingIndex < 0 && <QuestionRenderer
                    question={currentQuestion}
                    theme={theme}
                    value={answers[currentQuestion.id]}
                    variables={answerVariables}
                    error={validationError}
                    onSelectChoice={handleSelectChoice}
                    onSelectRating={handleSelectRating}
                    onTextChange={handleTextChange}
                    onSubmitEnter={() => void handleNextClick()}
                  />}

                  {questionBottomCanvasBlocks.map((block, blockIndex) => {
                    if (questionBottomPendingLoadingIndex >= 0 && blockIndex > questionBottomPendingLoadingIndex) return null;
                    if (block.type === "loading") return <TimedCanvasLoadingBlock key={block.id} block={block} color={theme.buttonColor} onComplete={completeCanvasLoading} />;
                    if (block.type === "columns") return <CanvasColumns key={block.id} layout={block.columnsLayout} mutedTextColor={theme.mutedTextColor} transformText={(text) => interpolateAnswerVariables(text, answerVariables)} />;
                    if (block.type === "title") return <CanvasTitleBlock key={block.id} block={block} className={`break-words font-bold ${textSizes.title}`} answerVariables={answerVariables} />;
                    if (block.type === "text") return <CanvasTextBlock key={block.id} block={block} className={textSizes.description} color={theme.mutedTextColor} answerVariables={answerVariables} />;
                    if (block.type === "image") return block.imageUrl ? <QuizMedia key={block.id} url={block.imageUrl} alt={block.content || "Imagem"} className={`mx-auto w-full rounded-xl object-cover ${block.imageMinimized ? "max-h-28" : "max-h-72"}`} /> : null;
                    if (block.type === "video") return block.content ? <QuizMedia key={block.id} url={block.content} alt="Vídeo" className="mx-auto aspect-video w-full rounded-xl bg-black object-contain" /> : null;
                    if (block.type === "audio") return block.content ? <audio key={block.id} controls src={block.content} className="w-full" /> : null;
                    if (block.type === "button") {
                      return <CanvasActionButton key={block.id} block={block} theme={theme} answerVariables={answerVariables} onContinue={() => void handleNextClick()} />;
                    }
                    if (block.type === "divider") return <hr key={block.id} className="border-slate-200" style={{ marginBlock: `${block.dividerSpacing ?? 24}px` }} />;
                    if (block.type === "alert") return <CanvasAlertBlock key={block.id} block={block} answerVariables={answerVariables} />;
                    if (block.type === "arguments") return <CanvasArguments key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                    if (block.type === "testimonial") return <blockquote key={block.id} className="rounded-2xl bg-slate-50 p-5 text-left text-sm italic text-slate-700"><CanvasRichContent block={block} answerVariables={answerVariables} /></blockquote>;
                    if (block.type === "faq") return <div key={block.id} className="rounded-xl border p-4 text-left text-sm" style={{ borderColor: theme.borderColor }}>{block.contentHtml ? <CanvasRichContent block={block} answerVariables={answerVariables} /> : <><p className="font-semibold">{interpolateAnswerVariables(block.content.split("\n")[0], answerVariables)}</p><p className="mt-2" style={{ color: theme.mutedTextColor }}>{interpolateAnswerVariables(block.content.split("\n").slice(1).join(" "), answerVariables)}</p></>}</div>;
                    if (block.type === "offer" || block.type === "contact" || block.type === "logo" || block.type === "guarantee") return <CanvasMarketingBlock key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                    if (block.type === "benefits") return <CanvasBenefitsBlock key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                    if (block.type === "countdown") return <CanvasCountdownBlock key={block.id} block={block} />;
                    return <CanvasTableBlock key={block.id} block={block} theme={theme} answerVariables={answerVariables} />;
                  })}

                  {questionPendingLoadingIndex < 0 && questionBottomPendingLoadingIndex < 0 && <div className="flex items-center justify-between gap-3 pt-2">
                    {settings.allowBackNavigation &&
                    (currentIndex > 0 || showStartScreen) ? (
                      <button
                        type="button"
                        onClick={handleBackClick}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium border transition-colors cursor-pointer"
                        style={{
                          borderRadius: btnRadius,
                          borderColor: theme.borderColor,
                          color: theme.mutedTextColor,
                        }}
                      >
                        <ArrowLeft className="h-4 w-4" />
                        Voltar
                      </button>
                    ) : (
                      <span />
                    )}

                    {!([...currentQuestion.appearance_config.canvasBlocks ?? [], ...currentQuestion.appearance_config.questionBottomBlocks ?? []].some((block) => block.type === "button")) && currentQuestion.appearance_config.buttonPosition !== "before_question" && <button
                      type="button"
                      disabled={completing}
                      onClick={() => void handleNextClick()}
                      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold shadow-sm transition-transform active:scale-98 disabled:opacity-60 cursor-pointer ${currentQuestion.appearance_config.buttonWidth === "full" ? "w-full" : currentQuestion.appearance_config.buttonWidth === "wide" ? "w-3/4" : "w-fit"} ${currentQuestion.appearance_config.buttonSize === "small" ? "min-h-9 px-4 py-2 text-xs" : currentQuestion.appearance_config.buttonSize === "large" ? "min-h-14 px-7 py-4 text-base" : "min-h-12 px-6 py-3 text-sm"}`}
                      style={{
                        backgroundColor: currentQuestion.appearance_config.buttonColor ?? theme.buttonColor,
                        color: currentQuestion.appearance_config.buttonTextColor ?? theme.buttonTextColor,
                        borderRadius: btnRadius,
                      }}
                    >
                      {completing
                        ? "Finalizando..."
                        : !getNextQuestionId(
                              questions,
                              currentQuestion.id,
                              answers[currentQuestion.id]
                            ) &&
                            !settings.breakdowns.some(
                              (screen) =>
                                screen.afterQuestionId === currentQuestion.id
                            )
                          ? "Concluir"
                          : currentQuestion.appearance_config.buttonText ||
                            "Continuar"}
                      <ArrowRight className="h-4 w-4" />
                    </button>}
                  </div>}
                </motion.div>
              )}

              {step === "ending" && (
                <motion.div
                  key="ending"
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.25 }}
                  className="text-center space-y-5 py-4"
                >
                  {getEndingContentOrder(settings.ending).map((key) => {
                    if (key === "image") return settings.ending.imageUrl ? <QuizMedia key={key} url={settings.ending.imageUrl} alt={settings.ending.title} className="mx-auto max-h-56 rounded-xl object-cover" autoPlay /> : null;
                    if (key === "title") return <h2 key={key} className={`font-bold ${textSizes.title}`}>{interpolateAnswerVariables(settings.ending.title, answerVariables)}</h2>;
                    if (key === "description") return <p key={key} className={textSizes.description} style={{ color: theme.mutedTextColor }}>{interpolateAnswerVariables(settings.ending.description, answerVariables)}</p>;
                    if (key.startsWith("extra-image:")) {
                      const item = settings.ending.extraImages?.find((extra) => `extra-image:${extra.id}` === key);
                      return item?.imageUrl ? <QuizMedia key={key} url={item.imageUrl} alt="Imagem adicional" className="mx-auto max-h-56 rounded-xl object-cover" autoPlay /> : null;
                    }
                    if (key.startsWith("text:")) {
                      const item = settings.ending.extraTexts?.find((extra) => `text:${extra.id}` === key);
                      if (!item?.text) return null;
                      return item.html ? <div key={key} className={textSizes.description} style={{ color: theme.mutedTextColor }} dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(interpolateAnswerVariablesInHtml(item.html, answerVariables)) }} /> : <p key={key} className={`whitespace-pre-line ${textSizes.description}`} style={{ color: theme.mutedTextColor }}>{interpolateAnswerVariables(item.text, answerVariables)}</p>;
                    }
                    const block = settings.ending.columnBlocks?.find((item) => `columns:${item.id}` === key);
                    return block ? <QuizContentColumns key={key} block={block} mutedTextColor={theme.mutedTextColor} textClassName={textSizes.description} transformText={(text) => interpolateAnswerVariables(text, answerVariables)} autoPlayVideos /> : null;
                  })}

                  {settings.report.enabled && reportResult && (
                    <section
                      aria-label="Relatório personalizado"
                      className={`space-y-3 text-left ${settings.report.hideContentCard ? "" : "rounded-2xl border p-4"}`}
                      style={settings.report.hideContentCard ? undefined : { borderColor: theme.borderColor }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold">
                          {reportResult.title}
                        </h3>
                        <span
                          className="rounded-full px-2.5 py-1 text-[11px] font-semibold"
                          style={{
                            backgroundColor: `${theme.buttonColor}18`,
                            color: theme.buttonColor,
                          }}
                        >
                          {reportResult.categoryName} · {reportResult.score} pontos
                        </span>
                      </div>
                      <p
                        className="whitespace-pre-wrap text-sm leading-6"
                        style={{ color: theme.mutedTextColor }}
                      >
                        {reportResult.summary}
                      </p>
                      {reportResult.recommendations && (
                        <div
                          className="border-t pt-3 text-sm leading-6"
                          style={{ borderColor: theme.borderColor }}
                        >
                          <p className="mb-1 text-xs font-semibold">
                            Recomendações
                          </p>
                          <p
                            className="whitespace-pre-wrap"
                            style={{ color: theme.mutedTextColor }}
                          >
                            {reportResult.recommendations}
                          </p>
                        </div>
                      )}
                    </section>
                  )}

                  {redirectCountdown !== null && validRedirectUrl && (
                    <p
                      className="text-xs font-medium"
                      style={{ color: theme.mutedTextColor }}
                    >
                      Redirecionando em {redirectCountdown}s...
                    </p>
                  )}

                  {settings.ending.showButton && validRedirectUrl && (
                    <div className="pt-2">
                      <a
                        href={validRedirectUrl}
                        className="inline-flex items-center gap-2 px-7 py-3.5 text-base font-semibold shadow-sm transition-transform active:scale-98"
                        style={{
                          backgroundColor: theme.buttonColor,
                          color: theme.buttonTextColor,
                          borderRadius: btnRadius,
                        }}
                      >
                        {settings.ending.buttonText || "Continuar"}
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>
    </div>
  );
}
