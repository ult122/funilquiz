"use client";

import * as React from "react";
import {
  Activity,
  BarChart3,
  CheckCircle2,
  CircleHelp,
  Filter,
  Users,
} from "lucide-react";
import type { QuizAnalyticsResult } from "@/lib/quiz/analytics";
import type { QuizAnalyticsTimelinePoint } from "@/lib/quiz/analyticsTimeline";
import type { QuizListItem } from "@/lib/quiz/types";

type AnalyticsTotals = Pick<
  QuizAnalyticsResult,
  | "totalSessions"
  | "completedSessions"
  | "abandonedSessions"
  | "activeSessions"
  | "completionRate"
  | "abandonmentRate"
>;

interface SingleAnalyticsResponse {
  mode: "single";
  analytics: QuizAnalyticsResult;
}

interface QuizComparison {
  quizId: string;
  title: string;
  totalSessions: number;
  completedSessions: number;
  abandonedSessions: number;
  activeSessions: number;
  completionRate: number;
  abandonmentRate: number;
}

interface AllAnalyticsResponse {
  mode: "all";
  analytics: AnalyticsTotals;
  quizzes: QuizComparison[];
  timeline: QuizAnalyticsTimelinePoint[];
}

type AnalyticsResponse = SingleAnalyticsResponse | AllAnalyticsResponse;

const periodOptions = [
  { value: "all", label: "Total (todo o período)" },
  { value: "30d", label: "Últimos 30 dias" },
  { value: "14d", label: "Últimos 14 dias" },
  { value: "7d", label: "Últimos 7 dias" },
  { value: "1d", label: "Último dia (24 horas)" },
] as const;

function formatPercent(value: number) {
  return `${value.toLocaleString("pt-BR", {
    maximumFractionDigits: 1,
  })}%`;
}

function formatTimelineLabel(start: string, period: string) {
  const date = new Date(start);
  if (period === "1d") {
    return date.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  if (period === "all") {
    return new Intl.DateTimeFormat("pt-BR", {
      month: "short",
      year: "2-digit",
      timeZone: "UTC",
    }).format(date);
  }
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
  }).format(date);
}

export function QuizAnalyticsPanel({ quizzes }: { quizzes: QuizListItem[] }) {
  const [selectedQuizId, setSelectedQuizId] = React.useState("all");
  const [selectedPeriod, setSelectedPeriod] = React.useState("all");
  const [filterQuestionId, setFilterQuestionId] = React.useState("");
  const [filterAnswer, setFilterAnswer] = React.useState("");
  const [response, setResponse] = React.useState<
    (AnalyticsResponse & { quizId: string; queryKey: string }) | null
  >(null);
  const [error, setError] = React.useState<{
    queryKey: string;
    message: string;
  } | null>(null);

  const activeQuizId =
    selectedQuizId === "all" || quizzes.some((quiz) => quiz.id === selectedQuizId)
      ? selectedQuizId
      : (quizzes[0]?.id ?? "all");
  const quizIdsKey = quizzes.map((quiz) => quiz.id).join(",");
  const queryKey = [
    activeQuizId,
    selectedPeriod,
    filterQuestionId,
    filterAnswer,
  ].join(":");
  const visibleError =
    error?.queryKey === queryKey ? error.message : null;
  const controlResponse =
    response?.quizId === activeQuizId && response.mode === "single"
      ? response
      : null;
  const selectedFilterQuestion = controlResponse?.analytics.filterQuestions.find(
    (question) => question.questionId === filterQuestionId
  );

  React.useEffect(() => {
    if (quizzes.length === 0) return;

    const controller = new AbortController();
    const params = new URLSearchParams();
    params.set("period", selectedPeriod);
    if (filterQuestionId && filterAnswer) {
      params.set("questionId", filterQuestionId);
      params.set("answer", filterAnswer);
    }
    const endpoint =
      activeQuizId === "all"
        ? "/api/dashboard/analytics"
        : `/api/quizzes/${activeQuizId}/analytics`;

    fetch(`${endpoint}?${params.toString()}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = (await res.json()) as
          | AnalyticsResponse
          | { error?: string };
        if (!res.ok) {
          throw new Error(
            "error" in data && typeof data.error === "string"
              ? data.error
              : "Não foi possível carregar as análises."
          );
        }
        setResponse({
          ...(data as AnalyticsResponse),
          quizId: activeQuizId,
          queryKey,
        });
        setError((current) =>
          current?.queryKey === queryKey ? null : current
        );
      })
      .catch((fetchError: unknown) => {
        if (
          fetchError instanceof DOMException &&
          fetchError.name === "AbortError"
        ) {
          return;
        }
        if (controller.signal.aborted) return;
        setError({
          queryKey,
          message:
            fetchError instanceof Error
              ? fetchError.message
              : "Não foi possível carregar as análises.",
        });
      });

    return () => controller.abort();
  }, [
    activeQuizId,
    filterAnswer,
    filterQuestionId,
    queryKey,
    quizIdsKey,
    quizzes.length,
    selectedPeriod,
  ]);

  const currentData =
    response?.queryKey === queryKey ? response : null;
  const currentAnalytics =
    currentData?.mode === "single" ? currentData.analytics : null;
  const allAnalytics =
    currentData?.mode === "all" ? currentData : null;
  const totals = currentData?.analytics;
  const currentDimension = currentAnalytics?.filterQuestions.find(
    (question) => question.questionId === filterQuestionId
  );
  const chartQuestions =
    currentAnalytics?.abandonmentsByQuestion.filter(
      (question) => question.count > 0
    ) ?? [];
  const maxDropoffs = Math.max(
    currentAnalytics?.abandonedBeforeFirstQuestion ?? 0,
    ...chartQuestions.map((question) => question.count),
    1
  );
  const abandonmentTotal = totals?.abandonedSessions ?? 0;

  return (
    <section className="glass-surface overflow-hidden rounded-[24px] border-black/[0.045]">
      <div className="border-b border-black/[0.05] bg-white/38 px-4 py-4 text-[#1d1d1f] sm:px-5 sm:py-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-xl">
            <div className="flex items-center gap-2 text-[#77777d]">
              <BarChart3 className="h-4 w-4" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.17em]">
                Análises do público
              </span>
            </div>
            <h2 className="mt-1.5 text-lg font-semibold tracking-[-0.045em] sm:text-xl">
              Entenda quem responde e onde para
            </h2>
            <p className="mt-1.5 text-sm leading-5 text-[#6e6e73]">
              Acompanhe sessões, conclusões e abandonos por período. Compare
              todos os quizzes ou analise um quiz específico.
            </p>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:min-w-[24rem]">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[#77777d]">
                Quiz
              </span>
              <select
                value={activeQuizId}
                onChange={(event) => {
                  setSelectedQuizId(event.target.value);
                  setFilterQuestionId("");
                  setFilterAnswer("");
                }}
                disabled={quizzes.length === 0}
                className="h-9 w-full rounded-xl border border-black/[0.08] bg-white/75 px-3 text-[13px] text-[#303035] outline-none transition focus:border-black/25 focus:ring-2 focus:ring-black/5 disabled:opacity-50 [&>option]:text-slate-900"
                aria-label="Filtrar análises por quiz"
              >
                {quizzes.length === 0 ? (
                  <option value="">Nenhum quiz criado</option>
                ) : (
                  <>
                    <option value="all">Todos os quizzes</option>
                    {quizzes.map((quiz) => (
                      <option key={quiz.id} value={quiz.id}>
                        {quiz.title}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[#77777d]">
                Período
              </span>
              <select
                value={selectedPeriod}
                onChange={(event) => setSelectedPeriod(event.target.value)}
                disabled={quizzes.length === 0}
                className="h-9 w-full rounded-xl border border-black/[0.08] bg-white/75 px-3 text-[13px] text-[#303035] outline-none transition focus:border-black/25 focus:ring-2 focus:ring-black/5 disabled:opacity-50 [&>option]:text-slate-900"
                aria-label="Filtrar participantes por período"
              >
                {periodOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-[#77777d]">
                Segmentar respostas por
              </span>
              <select
                value={filterQuestionId}
                onChange={(event) => {
                  setFilterQuestionId(event.target.value);
                  setFilterAnswer("");
                }}
                disabled={
                  activeQuizId === "all" ||
                  !controlResponse?.analytics.filterQuestions.length
                }
                className="h-9 w-full rounded-xl border border-black/[0.08] bg-white/75 px-3 text-[13px] text-[#303035] outline-none transition focus:border-black/25 focus:ring-2 focus:ring-black/5 disabled:opacity-50 [&>option]:text-slate-900"
                aria-label="Escolher pergunta para segmentar"
              >
                <option value="">
                  {activeQuizId === "all"
                    ? "Selecione um quiz específico"
                    : "Todos os participantes"}
                </option>
                {controlResponse?.analytics.filterQuestions.map((question) => (
                  <option key={question.questionId} value={question.questionId}>
                    {question.title}
                  </option>
                ))}
              </select>
            </label>

            {filterQuestionId && activeQuizId !== "all" && (
              <label className="block sm:col-span-2">
                <span className="mb-1.5 block text-xs font-medium text-[#77777d]">
                  Resposta
                </span>
                <select
                  value={filterAnswer}
                  onChange={(event) => setFilterAnswer(event.target.value)}
                  disabled={!selectedFilterQuestion?.answers.length}
                  className="h-9 w-full rounded-xl border border-black/[0.08] bg-white/75 px-3 text-[13px] text-[#303035] outline-none transition focus:border-black/25 focus:ring-2 focus:ring-black/5 disabled:opacity-50 [&>option]:text-slate-900"
                  aria-label="Filtrar por uma resposta"
                >
                  <option value="">Todas as respostas desta pergunta</option>
                  {selectedFilterQuestion?.answers.map((answer) => (
                    <option key={answer.value} value={answer.value}>
                      {answer.value} ({answer.count})
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-3 p-3 sm:p-4">
        {visibleError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {visibleError}
          </div>
        )}

        {quizzes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 px-5 py-10 text-center">
            <CircleHelp className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">
              Crie um quiz para começar a acompanhar as respostas
            </p>
          </div>
        ) : totals ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                icon={Users}
                label="Sessões iniciadas"
                value={totals.totalSessions}
                note="Cada sessão representa uma participação"
                tone="indigo"
              />
              <MetricCard
                icon={CheckCircle2}
                label="Concluíram"
                value={totals.completedSessions}
                note={`${formatPercent(totals.completionRate)} das sessões`}
                tone="emerald"
              />
              <MetricCard
                icon={Activity}
                label="Em andamento"
                value={totals.activeSessions}
                note="Ainda não concluíram o quiz"
                tone="blue"
              />
              <MetricCard
                icon={Filter}
                label="Abandonaram"
                value={totals.abandonedSessions}
                note={`${formatPercent(totals.abandonmentRate)} das sessões`}
                tone="rose"
              />
            </div>

            <ParticipantTimeline
              points={
                allAnalytics?.timeline ?? currentAnalytics?.timeline ?? []
              }
              period={selectedPeriod}
            />

            {allAnalytics ? (
              <AllQuizComparison quizzes={allAnalytics.quizzes} />
            ) : currentAnalytics ? (
              <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(18rem,0.8fr)]">
              <div className="glass-card rounded-[22px] p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-900">
                      Onde as pessoas abandonam
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      Sessões marcadas como abandonadas por inatividade. Sessões
                      em andamento não entram neste gráfico.
                    </p>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                    {abandonmentTotal} abandonos
                  </span>
                </div>

                {abandonmentTotal === 0 ? (
                  <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-white px-4 py-8 text-center text-sm text-slate-500">
                    Ainda não há abandonos registrados para este público.
                  </div>
                ) : (
                  <div className="mt-5 space-y-4">
                    {currentAnalytics.abandonedBeforeFirstQuestion > 0 && (
                      <DropoffBar
                        title="Antes da primeira pergunta"
                        count={currentAnalytics.abandonedBeforeFirstQuestion}
                        maxCount={maxDropoffs}
                        share={formatPercent(
                          (currentAnalytics.abandonedBeforeFirstQuestion /
                            abandonmentTotal) *
                            100
                        )}
                      />
                    )}
                    {chartQuestions.map((question) => (
                      <DropoffBar
                        key={question.questionId}
                        title={question.title}
                        count={question.count}
                        maxCount={maxDropoffs}
                        share={formatPercent(
                          (question.count / abandonmentTotal) * 100
                        )}
                        position={question.position + 1}
                      />
                    ))}
                    {currentAnalytics.unattributedAbandonments > 0 && (
                      <DropoffBar
                        title="Etapa não identificada"
                        count={currentAnalytics.unattributedAbandonments}
                        maxCount={maxDropoffs}
                        share={formatPercent(
                          (currentAnalytics.unattributedAbandonments /
                            abandonmentTotal) *
                            100
                        )}
                      />
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
                <div>
                  <h3 className="font-semibold text-slate-900">
                    Respostas do público
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    Perguntas de escolha e avaliação podem ser usadas para
                    segmentar os indicadores, como gênero ou objetivo.
                  </p>
                </div>

                {!filterQuestionId || !currentDimension ? (
                  <div className="mt-5 flex min-h-40 flex-col items-center justify-center rounded-xl bg-slate-50 px-4 text-center">
                    <Filter className="h-5 w-5 text-slate-400" />
                    <p className="mt-2 text-sm font-medium text-slate-700">
                      Escolha uma pergunta no filtro
                    </p>
                    <p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">
                      As opções e quantas pessoas escolheram cada resposta
                      aparecerão aqui.
                    </p>
                  </div>
                ) : currentDimension.answers.length === 0 ? (
                  <div className="mt-5 rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
                    Ainda não há respostas para esta pergunta.
                  </div>
                ) : (
                  <div className="mt-5 space-y-4">
                    <p className="text-xs text-slate-500">
                      {currentDimension.respondentCount} pessoas responderam
                      esta pergunta.
                    </p>
                    {currentDimension.answers.map((answer) => {
                      const share =
                        currentDimension.respondentCount > 0
                          ? Math.round(
                              (answer.count /
                                currentDimension.respondentCount) *
                                100
                            )
                          : 0;
                      return (
                        <div key={answer.value}>
                          <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                            <span
                              className="min-w-0 truncate font-medium text-slate-700"
                              title={answer.value}
                            >
                              {answer.value}
                            </span>
                            <span className="shrink-0 text-slate-500">
                              {answer.count} · {share}%
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#1d1d1f] to-[#55a58a] transition-[width]"
                              style={{ width: `${Math.min(share, 100)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                    <p className="text-[11px] leading-4 text-slate-400">
                      Os percentuais consideram quem respondeu; em perguntas de
                      múltipla escolha, uma pessoa pode selecionar mais de uma
                      opção.
                    </p>
                  </div>
                )}
              </div>
              </div>
            ) : null}

            <p className="text-[11px] leading-4 text-slate-400">
              O período considera a data de início da sessão. Os números contam
              sessões, não pessoas únicas deduplicadas.
              {activeQuizId !== "all" &&
                " Respostas abertas e dados de contato não são usados para criar filtros."}
            </p>
          </>
        ) : visibleError ? (
          <div className="rounded-2xl border border-dashed border-rose-200 bg-rose-50/40 px-5 py-10 text-center text-sm text-rose-700">
            Não foi possível exibir os dados desta análise.
          </div>
        ) : (
          <div
            aria-live="polite"
            className="rounded-2xl border border-dashed border-slate-200 px-5 py-12 text-center"
          >
            <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />
            <p className="mt-3 text-sm text-slate-500">
              Carregando análises...
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

function ParticipantTimeline({
  points,
  period,
}: {
  points: QuizAnalyticsTimelinePoint[];
  period: string;
}) {
  const maxCount = Math.max(1, ...points.map((point) => point.count));
  const width = 760;
  const height = 210;
  const left = 44;
  const right = 18;
  const top = 18;
  const bottom = 174;
  const chartWidth = width - left - right;
  const chartHeight = bottom - top;
  const coordinates = points.map((point, index) => {
    const x =
      points.length === 1
        ? left + chartWidth / 2
        : left + (index / (points.length - 1)) * chartWidth;
    const y = bottom - (point.count / maxCount) * chartHeight;
    return { ...point, x, y };
  });
  const linePath = coordinates
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`)
    .join(" ");
  const areaPath =
    coordinates.length > 0
      ? `${linePath} L ${coordinates[coordinates.length - 1].x} ${bottom} L ${coordinates[0].x} ${bottom} Z`
      : "";
  const labelIndexes = new Set<number>();
  const labelCount = Math.min(period === "1d" ? 5 : 3, points.length);
  for (let index = 0; index < labelCount; index += 1) {
    labelIndexes.add(
      labelCount === 1
        ? 0
        : Math.round((index / (labelCount - 1)) * (points.length - 1))
    );
  }
  const yTicks = [...new Set([maxCount, Math.ceil(maxCount / 2), 0])];
  const intervalLabel =
    period === "all" ? "por mês" : period === "1d" ? "por hora" : "por dia";

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-slate-900">
            Participações ao longo do tempo
          </h3>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Novas sessões iniciadas {intervalLabel} no período selecionado.
          </p>
        </div>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
          {points.reduce((sum, point) => sum + point.count, 0).toLocaleString(
            "pt-BR"
          )}{" "}
          sessões
        </span>
      </div>

      {coordinates.length === 0 || !points.some((point) => point.count > 0) ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-9 text-center text-sm text-slate-500">
          Não há participações no período selecionado.
        </div>
      ) : (
        <div className="mt-3 overflow-hidden">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-auto w-full"
            role="img"
            aria-label={`Participações iniciadas ${intervalLabel}`}
          >
            <defs>
              <linearGradient id="participants-area" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#6366f1" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#6366f1" stopOpacity="0.01" />
              </linearGradient>
              <linearGradient id="participants-line" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0%" stopColor="#4f46e5" />
                <stop offset="100%" stopColor="#8b5cf6" />
              </linearGradient>
            </defs>
            {yTicks.map((tick) => {
              const y = bottom - (tick / maxCount) * chartHeight;
              return (
                <g key={tick}>
                  <line
                    x1={left}
                    x2={width - right}
                    y1={y}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeDasharray={tick === 0 ? undefined : "4 5"}
                  />
                  <text
                    x={left - 10}
                    y={y + 4}
                    textAnchor="end"
                    fill="#94a3b8"
                    fontSize="11"
                  >
                    {tick}
                  </text>
                </g>
              );
            })}
            <path d={areaPath} fill="url(#participants-area)" />
            <path
              d={linePath}
              fill="none"
              stroke="url(#participants-line)"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="3"
            />
            {coordinates.map((point) => (
              <circle
                key={point.start}
                cx={point.x}
                cy={point.y}
                r="3.5"
                fill="#fff"
                stroke="#6366f1"
                strokeWidth="2"
              >
                <title>
                  {formatTimelineLabel(point.start, period)}: {point.count}{" "}
                  sessões
                </title>
              </circle>
            ))}
            {[...labelIndexes].map((index) => (
              <text
                key={points[index].start}
                x={coordinates[index].x}
                y={height - 10}
                textAnchor="middle"
                fill="#64748b"
                fontSize="11"
              >
                {formatTimelineLabel(points[index].start, period)}
              </text>
            ))}
          </svg>
        </div>
      )}
    </div>
  );
}

function AllQuizComparison({ quizzes }: { quizzes: QuizComparison[] }) {
  const maxSessions = Math.max(
    1,
    ...quizzes.map((quiz) => quiz.totalSessions)
  );
  const hasSessions = quizzes.some((quiz) => quiz.totalSessions > 0);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="font-semibold text-slate-900">
            Todos os quizzes juntos
          </h3>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Compare sessões concluídas, abandonadas e em andamento em cada quiz.
          </p>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Concluíram
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-500" />
            Abandonaram
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sky-500" />
            Em andamento
          </span>
        </div>
      </div>

      {!hasSessions ? (
        <div className="mt-5 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-9 text-center text-sm text-slate-500">
          Não há participações no período selecionado.
        </div>
      ) : (
        <div className="mt-5 max-h-[24rem] space-y-4 overflow-y-auto pr-2">
          {quizzes
            .filter((quiz) => quiz.totalSessions > 0)
            .map((quiz) => (
              <div key={quiz.quizId}>
                <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                  <span
                    className="min-w-0 truncate font-medium text-slate-800"
                    title={quiz.title}
                  >
                    {quiz.title}
                  </span>
                  <span className="shrink-0 font-semibold text-slate-700">
                    {quiz.totalSessions.toLocaleString("pt-BR")} sessões
                  </span>
                </div>
                <div
                  role="img"
                  aria-label={`${quiz.title}: ${quiz.completedSessions} concluíram, ${quiz.abandonedSessions} abandonaram, ${quiz.activeSessions} em andamento`}
                  className="flex h-3 overflow-hidden rounded-full bg-slate-100"
                >
                  <div
                    className="h-full bg-emerald-500 transition-[width]"
                    style={{
                      width: `${(quiz.completedSessions / maxSessions) * 100}%`,
                    }}
                  />
                  <div
                    className="h-full bg-rose-500 transition-[width]"
                    style={{
                      width: `${(quiz.abandonedSessions / maxSessions) * 100}%`,
                    }}
                  />
                  <div
                    className="h-full bg-sky-500 transition-[width]"
                    style={{
                      width: `${(quiz.activeSessions / maxSessions) * 100}%`,
                    }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  {quiz.completedSessions} concluíram
                  <span className="mx-1.5 text-slate-300">·</span>
                  {quiz.abandonedSessions} abandonaram
                  <span className="mx-1.5 text-slate-300">·</span>
                  {quiz.activeSessions} em andamento
                  <span className="mx-1.5 text-slate-300">·</span>
                  {formatPercent(quiz.abandonmentRate)} de abandono
                </p>
              </div>
            ))}
        </div>
      )}

      <p className="mt-4 rounded-xl bg-indigo-50 px-3 py-2.5 text-xs leading-5 text-indigo-800">
        Para ver em qual pergunta as pessoas pararam ou segmentar por gênero e
        outras respostas, selecione um quiz específico.
      </p>
    </div>
  );
}

function MetricCard({
  icon: Icon,
  label,
  value,
  note,
  tone,
}: {
  icon: typeof Users;
  label: string;
  value: number;
  note: string;
  tone: "indigo" | "emerald" | "blue" | "rose";
}) {
  const toneStyles = {
    indigo: "bg-[#eef0f5] text-[#555b68]",
    emerald: "bg-emerald-50 text-emerald-700",
    blue: "bg-sky-50 text-sky-700",
    rose: "bg-rose-50 text-rose-700",
  }[tone];

  return (
    <div className="rounded-2xl border border-black/[0.045] bg-white/70 p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-2 text-xl font-semibold tracking-tight text-[#252529]">
            {value.toLocaleString("pt-BR")}
          </p>
        </div>
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${toneStyles}`}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2 text-[11px] text-slate-500">{note}</p>
    </div>
  );
}

function DropoffBar({
  title,
  count,
  maxCount,
  share,
  position,
}: {
  title: string;
  count: number;
  maxCount: number;
  share: string;
  position?: number;
}) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
        <span className="min-w-0 truncate font-medium text-slate-700" title={title}>
          {position ? `Pergunta ${position}: ` : ""}
          {title}
        </span>
        <span className="shrink-0 text-slate-500">
          {count} <span className="text-slate-400">· {share}</span>
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-white ring-1 ring-slate-200">
        <div
          className="h-full rounded-full bg-gradient-to-r from-rose-500 via-orange-400 to-amber-300 transition-[width]"
          style={{ width: `${Math.max((count / maxCount) * 100, 2)}%` }}
        />
      </div>
    </div>
  );
}
