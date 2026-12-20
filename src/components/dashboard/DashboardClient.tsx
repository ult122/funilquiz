"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Pencil,
  Eye,
  Copy,
  Trash2,
  Share2,
  Users,
  BarChart3,
  CheckCircle2,
  Clock,
  Globe,
  FileEdit,
  Percent,
  AlertTriangle,
} from "lucide-react";
import type { DashboardKPIs, QuizListItem } from "@/lib/quiz/types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { CreateQuizModal } from "./CreateQuizModal";
import { ShareQuizModal } from "./ShareQuizModal";
import { QuizAnalyticsPanel } from "./QuizAnalyticsPanel";

function formatDate(iso: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

export function DashboardClient({
  initialKpis,
  initialQuizzes,
  isAdministrator = false,
  view = "quizzes",
}: {
  initialKpis: DashboardKPIs;
  initialQuizzes: QuizListItem[];
  isAdministrator?: boolean;
  view?: "quizzes" | "analytics";
}) {
  const router = useRouter();
  const [quizzes, setQuizzes] = React.useState<QuizListItem[]>(initialQuizzes);
  const [kpis, setKpis] = React.useState<DashboardKPIs>(initialKpis);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [shareQuiz, setShareQuiz] = React.useState<QuizListItem | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<QuizListItem | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  async function handleDuplicate(quiz: QuizListItem) {
    setBusyId(quiz.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/quizzes/${quiz.id}/duplicate`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error ?? "Erro ao duplicar quiz.");
        return;
      }
      router.refresh();
      const created: QuizListItem = {
        ...quiz,
        ...data.quiz,
        status: "draft",
        views_count: 0,
        participantsCount: 0,
        completedCount: 0,
        partialCount: 0,
      };
      setQuizzes((prev) => [created, ...prev]);
      setKpis((prev) => ({ ...prev, quizzesCreated: prev.quizzesCreated + 1 }));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      const res = await fetch(`/api/quizzes/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setQuizzes((prev) => prev.filter((q) => q.id !== deleteTarget.id));
        setKpis((prev) => ({
          ...prev,
          quizzesCreated: Math.max(0, prev.quizzesCreated - 1),
          quizzesPublished:
            deleteTarget.status === "published"
              ? Math.max(0, prev.quizzesPublished - 1)
              : prev.quizzesPublished,
        }));
        setDeleteTarget(null);
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  function handleStatusChange(quizId: string, newStatus: "published" | "draft") {
    setQuizzes((prev) =>
      prev.map((q) => (q.id === quizId ? { ...q, status: newStatus } : q))
    );
    setShareQuiz((prev) =>
      prev && prev.id === quizId ? { ...prev, status: newStatus } : prev
    );
    router.refresh();
  }

  const statCards = [
    {
      label: "Quizzes criados",
      value: kpis.quizzesCreated,
      icon: FileEdit,
      color: "text-[#5b5b61] bg-[#edf1ee]",
    },
    {
      label: "Quizzes publicados",
      value: kpis.quizzesPublished,
      icon: Globe,
      color: "text-[#1d1d1f] bg-[#f0f0f2]",
    },
    {
      label: "Total de visualizações",
      value: kpis.totalViews,
      icon: Eye,
      color: "text-[#486c74] bg-[#edf3f3]",
    },
    {
      label: "Total de participantes",
      value: kpis.totalParticipants,
      icon: Users,
      color: "text-[#526d67] bg-[#edf3ef]",
    },
    {
      label: "Respostas concluídas",
      value: kpis.completedResponses,
      icon: CheckCircle2,
      color: "text-emerald-800 bg-emerald-50",
    },
    {
      label: "Respostas parciais",
      value: kpis.partialResponses,
      icon: Clock,
      color: "text-amber-800 bg-amber-50",
    },
    {
      label: "Taxa de conclusão",
      value: `${kpis.completionRate}%`,
      icon: Percent,
      color: "text-emerald-800 bg-emerald-50",
    },
    {
      label: "Taxa de abandono",
      value: `${kpis.abandonmentRate}%`,
      icon: BarChart3,
      color: "text-rose-700 bg-rose-50",
    },
  ];

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-7 sm:px-6 sm:py-9 lg:px-8 lg:py-10">
      <div className="mb-7 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#85858b]">
            ESPAÇO DE CRIAÇÃO
          </p>
          <h1 className="text-[30px] font-semibold tracking-[-0.065em] text-[#1d1d1f] sm:text-[38px]">
            {view === "analytics" ? "Dashboard" : "Meu Quiz"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#6e6e73] sm:text-[15px]">
            Crie, publique e acompanhe todos os leads capturados pelos seus quizzes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/planos" className="inline-flex h-10 items-center rounded-full border border-black/[0.08] bg-white/70 px-4 text-sm font-medium text-[#505056] hover:bg-white">
            Planos
          </Link>
          <Button size="lg" className="h-10 rounded-full px-5" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Criar quiz
          </Button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {feedback}
        </div>
      )}

      {view === "analytics" && <section className="mb-7 space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[#1d1d1f]">
              Visão geral
            </h2>
            <p className="mt-1 text-xs text-[#85858b]">
              Indicadores acumulados da sua conta
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:gap-4">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="glass-card group rounded-2xl p-3 sm:p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium leading-4 text-[#77777d] sm:text-xs">
                    {card.label}
                  </span>
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${card.color}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                </div>
                <p className="mt-3 text-[24px] font-semibold leading-none tracking-[-0.055em] text-[#1d1d1f] sm:text-[28px]">
                  {card.value}
                </p>
              </div>
            );
          })}
        </div>
      </section>}

      {view === "analytics" && <div className="mb-7"><QuizAnalyticsPanel quizzes={quizzes} /></div>}

      {/* Lista de Quizzes */}
      {view === "quizzes" && <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[#1d1d1f]">
              Seus quizzes
            </h2>
            <p className="mt-1 text-xs text-[#85858b]">
              Gerencie publicação, respostas e aparência
            </p>
          </div>
          <span className="rounded-full border border-black/[0.07] bg-white/70 px-3 py-1.5 text-xs font-medium text-[#6e6e73] backdrop-blur-xl">
            {quizzes.length} {quizzes.length === 1 ? "quiz" : "quizzes"}
          </span>
        </div>

        {quizzes.length === 0 ? (
          <div className="glass-surface rounded-[28px] border-dashed border-black/15 bg-white/45 px-5 py-16 text-center sm:px-10">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-black/[0.05] bg-white/80 text-[#45454b] shadow-sm">
              <FileEdit className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-base font-semibold tracking-tight text-[#1d1d1f]">
              Nenhum quiz criado ainda
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-[#6e6e73]">
              Escolha um modelo pronto ou comece do zero e publique seu primeiro quiz em
              menos de 5 minutos.
            </p>
            <Button className="mt-6 rounded-xl" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Criar primeiro quiz
            </Button>
          </div>
        ) : (
          <div className="grid gap-4">
            {quizzes.map((quiz) => {
              const statusBadge =
                quiz.status === "published" ? (
                  <Badge variant="success">Publicado</Badge>
                ) : quiz.status === "archived" ? (
                  <Badge variant="neutral">Arquivado</Badge>
                ) : (
                  <Badge variant="warning">Rascunho</Badge>
                );

              const previewHref =
                quiz.status === "published"
                  ? `/q/${quiz.slug}`
                  : `/q/${quiz.slug}?preview=1`;

              return (
                <div
                  key={quiz.id}
                  className="glass-card flex flex-col justify-between gap-5 rounded-[24px] p-4 sm:p-5 lg:flex-row lg:items-center"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Link
                        href={`/quizzes/${quiz.id}/edit`}
                        className="truncate text-[15px] font-semibold tracking-[-0.025em] text-[#252529] transition-colors hover:text-[#000000]"
                      >
                        {quiz.title}
                      </Link>
                      {statusBadge}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#85858b]">
                      <span>Criado em {formatDate(quiz.created_at)}</span>
                      <span>
                        <strong className="text-[#424248]">
                          {quiz.participantsCount}
                        </strong>{" "}
                        participantes
                      </span>
                      <span>
                        <strong className="text-emerald-800">
                          {quiz.completedCount}
                        </strong>{" "}
                        concluídos
                      </span>
                      <span>
                        <strong className="text-amber-800">
                          {quiz.partialCount}
                        </strong>{" "}
                        parciais
                      </span>
                      <span>
                        <strong className="text-[#424248]">
                          {quiz.views_count}
                        </strong>{" "}
                        visualizações
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/quizzes/${quiz.id}/edit`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1d1d1f] px-4 text-xs font-medium text-white transition-all hover:-translate-y-0.5 hover:bg-black"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Editar
                    </Link>

                    <Link
                      href={`/quizzes/${quiz.id}/participants`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/75 px-4 text-xs font-medium text-[#505056] transition-colors hover:border-black/15 hover:bg-white"
                    >
                      <Users className="h-3.5 w-3.5" />
                      Respostas ({quiz.participantsCount})
                    </Link>

                    <a
                      href={previewHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/75 px-4 text-xs font-medium text-[#505056] transition-colors hover:border-black/15 hover:bg-white"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Visualizar
                    </a>

                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9"
                      onClick={() => setShareQuiz(quiz)}
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      Compartilhar
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-9"
                      loading={busyId === quiz.id}
                      onClick={() => handleDuplicate(quiz)}
                      title="Duplicar quiz"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span className="hidden xl:inline">Duplicar</span>
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-9 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      onClick={() => setDeleteTarget(quiz)}
                      title="Excluir quiz"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>}

      <CreateQuizModal open={createOpen} onClose={() => setCreateOpen(false)} isAdministrator={isAdministrator} />

      <ShareQuizModal
        quiz={shareQuiz}
        onClose={() => setShareQuiz(null)}
        onStatusChange={handleStatusChange}
      />

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Excluir quiz"
        description="Esta ação remove o quiz, perguntas, sessões e respostas permanentemente."
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
            <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
            <span>
              Tem certeza que deseja excluir{" "}
              <strong>{deleteTarget?.title}</strong>? Não será possível desfazer.
            </span>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              loading={busyId === deleteTarget?.id}
              onClick={handleDelete}
            >
              Excluir definitivamente
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
