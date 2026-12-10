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
}: {
  initialKpis: DashboardKPIs;
  initialQuizzes: QuizListItem[];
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
      color: "text-slate-700 bg-slate-100",
    },
    {
      label: "Quizzes publicados",
      value: kpis.quizzesPublished,
      icon: Globe,
      color: "text-blue-700 bg-blue-50",
    },
    {
      label: "Total de visualizações",
      value: kpis.totalViews,
      icon: Eye,
      color: "text-indigo-700 bg-indigo-50",
    },
    {
      label: "Total de participantes",
      value: kpis.totalParticipants,
      icon: Users,
      color: "text-violet-700 bg-violet-50",
    },
    {
      label: "Respostas concluídas",
      value: kpis.completedResponses,
      icon: CheckCircle2,
      color: "text-emerald-700 bg-emerald-50",
    },
    {
      label: "Respostas parciais",
      value: kpis.partialResponses,
      icon: Clock,
      color: "text-amber-700 bg-amber-50",
    },
    {
      label: "Taxa de conclusão",
      value: `${kpis.completionRate}%`,
      icon: Percent,
      color: "text-emerald-700 bg-emerald-50",
    },
    {
      label: "Taxa de abandono",
      value: `${kpis.abandonmentRate}%`,
      icon: BarChart3,
      color: "text-rose-700 bg-rose-50",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">
            Crie, publique e acompanhe todos os leads capturados pelos seus quizzes.
          </p>
        </div>
        <Button size="lg" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Criar quiz
        </Button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {feedback}
        </div>
      )}

      <QuizAnalyticsPanel quizzes={quizzes} />

      {/* Métricas principais */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  {card.label}
                </span>
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-lg ${card.color}`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">
                {card.value}
              </p>
            </div>
          );
        })}
      </section>

      {/* Lista de Quizzes */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Seus Quizzes</h2>
          <span className="text-xs text-slate-500">
            {quizzes.length} {quizzes.length === 1 ? "quiz" : "quizzes"}
          </span>
        </div>

        {quizzes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <h3 className="text-base font-semibold text-slate-900">
              Nenhum quiz criado ainda
            </h3>
            <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
              Escolha um modelo pronto ou comece do zero e publique seu primeiro quiz em
              menos de 5 minutos.
            </p>
            <Button className="mt-5" onClick={() => setCreateOpen(true)}>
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
                  className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs hover:border-slate-300 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Link
                        href={`/quizzes/${quiz.id}/edit`}
                        className="text-base font-semibold text-slate-900 hover:text-blue-600 truncate"
                      >
                        {quiz.title}
                      </Link>
                      {statusBadge}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span>Criado em {formatDate(quiz.created_at)}</span>
                      <span>
                        <strong className="text-slate-700">
                          {quiz.participantsCount}
                        </strong>{" "}
                        participantes
                      </span>
                      <span>
                        <strong className="text-emerald-700">
                          {quiz.completedCount}
                        </strong>{" "}
                        concluídos
                      </span>
                      <span>
                        <strong className="text-amber-700">
                          {quiz.partialCount}
                        </strong>{" "}
                        parciais
                      </span>
                      <span>
                        <strong className="text-slate-700">
                          {quiz.views_count}
                        </strong>{" "}
                        visualizações
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/quizzes/${quiz.id}/edit`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800 transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Editar
                    </Link>

                    <Link
                      href={`/quizzes/${quiz.id}/participants`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <Users className="h-3.5 w-3.5" />
                      Respostas ({quiz.participantsCount})
                    </Link>

                    <a
                      href={previewHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors"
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
      </section>

      <CreateQuizModal open={createOpen} onClose={() => setCreateOpen(false)} />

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
