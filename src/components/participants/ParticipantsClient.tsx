"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Search,
  Download,
  RefreshCw,
  Eye,
  Trash2,
  Pencil,
  ShieldCheck,
} from "lucide-react";
import type { QuizSessionRecord } from "@/lib/quiz/types";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

type FilterTab = "all" | "in_progress" | "completed" | "abandoned";

function formatDateTime(iso: string | null) {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

function getProgressPct(session: QuizSessionRecord): number {
  if (session.status === "completed") return 100;
  if (!session.total_questions || session.total_questions <= 0) return 0;
  return Math.min(
    100,
    Math.round((session.answered_count / session.total_questions) * 100)
  );
}

function renderStatusBadge(status: QuizSessionRecord["status"]) {
  switch (status) {
    case "completed":
      return <Badge variant="success">Concluído</Badge>;
    case "in_progress":
      return <Badge variant="info">Em andamento</Badge>;
    case "abandoned":
      return <Badge variant="danger">Abandonado</Badge>;
    case "started":
    default:
      return <Badge variant="warning">Iniciado</Badge>;
  }
}

export function ParticipantsClient({
  quiz,
  initialSessions,
}: {
  quiz: {
    id: string;
    title: string;
    slug: string;
    inactivity_timeout_minutes: number;
  };
  initialSessions: QuizSessionRecord[];
}) {
  const [sessions, setSessions] = React.useState<QuizSessionRecord[]>(initialSessions);
  const [tab, setTab] = React.useState<FilterTab>("all");
  const [search, setSearch] = React.useState("");
  const [selectedSession, setSelectedSession] =
    React.useState<QuizSessionRecord | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  async function refreshData() {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/quizzes/${quiz.id}/participants`);
      if (res.ok) {
        const data = await res.json();
        setSessions(data.sessions ?? []);
      }
    } finally {
      setRefreshing(false);
    }
  }

  async function handleDeleteSession(sessionId: string) {
    setDeletingId(sessionId);
    try {
      const res = await fetch(
        `/api/quizzes/${quiz.id}/participants?sessionId=${sessionId}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        if (selectedSession?.id === sessionId) setSelectedSession(null);
      }
    } finally {
      setDeletingId(null);
    }
  }

  const counts = React.useMemo(() => {
    return {
      all: sessions.length,
      in_progress: sessions.filter(
        (s) => s.status === "started" || s.status === "in_progress"
      ).length,
      completed: sessions.filter((s) => s.status === "completed").length,
      abandoned: sessions.filter((s) => s.status === "abandoned").length,
    };
  }, [sessions]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return sessions.filter((s) => {
      if (
        tab === "in_progress" &&
        s.status !== "started" &&
        s.status !== "in_progress"
      ) {
        return false;
      }
      if (tab === "completed" && s.status !== "completed") return false;
      if (tab === "abandoned" && s.status !== "abandoned") return false;

      if (!q) return true;
      return (
        (s.respondent_name ?? "").toLowerCase().includes(q) ||
        (s.respondent_email ?? "").toLowerCase().includes(q) ||
        (s.respondent_phone ?? "").toLowerCase().includes(q)
      );
    });
  }, [sessions, tab, search]);

  function handleExportCsv() {
    const headers = [
      "ID",
      "Status",
      "Nome",
      "Email",
      "Telefone",
      "Início",
      "Última atividade",
      "Respondidas",
      "Total perguntas",
      "Progresso (%)",
      "UTM Source",
      "UTM Medium",
      "UTM Campaign",
      "Respostas",
    ];

    const rows = filtered.map((s) => {
      const answersSummary = (s.answers ?? [])
        .map((a) => `${a.question_title_snapshot}: ${a.answer_text ?? ""}`)
        .join(" | ");
      return [
        s.id,
        s.status,
        s.respondent_name ?? "",
        s.respondent_email ?? "",
        s.respondent_phone ?? "",
        s.started_at,
        s.last_activity_at,
        String(s.answered_count),
        String(s.total_questions),
        String(getProgressPct(s)),
        s.utm_source ?? "",
        s.utm_medium ?? "",
        s.utm_campaign ?? "",
        answersSummary,
      ];
    });

    const escapeCell = (val: string) =>
      `"${val.replace(/"/g, '""')}"`;

    const csv = [
      headers.map(escapeCell).join(","),
      ...rows.map((r) => r.map(escapeCell).join(",")),
    ].join("\n");

    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `participantes-${quiz.slug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const tabs: { key: FilterTab; label: string; count: number }[] = [
    { key: "all", label: "Todos", count: counts.all },
    { key: "in_progress", label: "Em andamento", count: counts.in_progress },
    { key: "completed", label: "Concluídos", count: counts.completed },
    { key: "abandoned", label: "Abandonados", count: counts.abandoned },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            title="Voltar ao Dashboard"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Participantes — {quiz.title}
            </h1>
            <p className="text-xs text-slate-500">
              Respostas salvas automaticamente em tempo real. Abandono após{" "}
              {quiz.inactivity_timeout_minutes} min de inatividade.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/quizzes/${quiz.id}/edit`}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Pencil className="h-3.5 w-3.5" />
            Voltar ao editor
          </Link>
          <Button
            variant="outline"
            size="sm"
            className="h-9"
            loading={refreshing}
            onClick={refreshData}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Atualizar
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-9"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </Button>
        </div>
      </div>

      {/* Filtros e Busca */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                tab === t.key
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {t.label}
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                  tab === t.key ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar nome, e-mail ou telefone..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs text-slate-800 outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {/* Tabela de Participantes */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              Nenhum participante encontrado nesta visualização.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Assim que alguém acessar o quiz, os dados aparecerão aqui em tempo real.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase tracking-wide">
                <tr>
                  <th className="px-4 py-3 font-semibold">Participante</th>
                  <th className="px-4 py-3 font-semibold">Contato</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Progresso</th>
                  <th className="px-4 py-3 font-semibold">Início / Atividade</th>
                  <th className="px-4 py-3 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => {
                  const pct = getProgressPct(s);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900">
                          {s.respondent_name || "Visitante anônimo"}
                        </p>
                        {s.utm_source && (
                          <span className="text-[11px] text-slate-400">
                            Origem: {s.utm_source}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 space-y-0.5 text-slate-600">
                        <p>{s.respondent_email || "—"}</p>
                        <p className="text-slate-400">
                          {s.respondent_phone || "—"}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">{renderStatusBadge(s.status)}</td>
                      <td className="px-4 py-3.5 min-w-[140px]">
                        <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1">
                          <span>
                            {s.answered_count}/{s.total_questions} resp.
                          </span>
                          <span className="font-semibold">{pct}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-blue-600 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 space-y-0.5">
                        <p>Início: {formatDateTime(s.started_at)}</p>
                        <p className="text-slate-400">
                          Última: {formatDateTime(s.last_activity_at)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedSession(s)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Respostas
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            loading={deletingId === s.id}
                            onClick={() => handleDeleteSession(s.id)}
                            className="text-rose-600 hover:bg-rose-50"
                            title="Excluir registro (LGPD)"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Respostas Detalhadas */}
      <Modal
        open={Boolean(selectedSession)}
        onClose={() => setSelectedSession(null)}
        title={selectedSession?.respondent_name || "Visitante anônimo"}
        description={
          selectedSession
            ? `Iniciado em ${formatDateTime(selectedSession.started_at)} · Última atividade ${formatDateTime(selectedSession.last_activity_at)}`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {selectedSession && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div>
                <span className="text-slate-400 block">E-mail</span>
                <strong className="text-slate-800">
                  {selectedSession.respondent_email || "Não informado"}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block">Telefone</span>
                <strong className="text-slate-800">
                  {selectedSession.respondent_phone || "Não informado"}
                </strong>
              </div>
              <div>
                <span className="text-slate-400 block">Status</span>
                <div className="mt-0.5">
                  {renderStatusBadge(selectedSession.status)}
                </div>
              </div>
            </div>

            {selectedSession.consent_given && (
              <div className="flex items-center gap-2 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                Consentimento LGPD registrado em{" "}
                {formatDateTime(selectedSession.consent_at)}
              </div>
            )}

            {selectedSession.report_snapshot && (
              <section className="space-y-2 rounded-xl border border-violet-200 bg-violet-50/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-violet-900">
                    {selectedSession.report_snapshot.title}
                  </h3>
                  <span className="shrink-0 rounded-full bg-white px-2 py-1 text-[10px] font-semibold text-violet-800">
                    {selectedSession.report_snapshot.categoryName} ·{" "}
                    {selectedSession.report_snapshot.score} pontos
                  </span>
                </div>
                <p className="whitespace-pre-wrap text-xs leading-5 text-violet-900/80">
                  {selectedSession.report_snapshot.summary}
                </p>
                {selectedSession.report_snapshot.recommendations && (
                  <p className="whitespace-pre-wrap border-t border-violet-200 pt-2 text-xs leading-5 text-violet-900/80">
                    {selectedSession.report_snapshot.recommendations}
                  </p>
                )}
              </section>
            )}

            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Respostas fornecidas ({selectedSession.answers?.length ?? 0})
              </h3>
              {!selectedSession.answers || selectedSession.answers.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Este participante ainda não respondeu nenhuma pergunta.
                </p>
              ) : (
                <div className="space-y-2">
                  {selectedSession.answers.map((ans) => (
                    <div
                      key={ans.id}
                      className="rounded-xl border border-slate-200 p-3 text-xs"
                    >
                      <p className="font-semibold text-slate-800">
                        {ans.question_title_snapshot}
                      </p>
                      <p className="mt-1 text-slate-600 whitespace-pre-wrap">
                        {ans.answer_text || "—"}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <Button
                variant="ghost"
                size="sm"
                className="text-rose-600 hover:bg-rose-50"
                loading={deletingId === selectedSession.id}
                onClick={() => handleDeleteSession(selectedSession.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Excluir dados (LGPD)
              </Button>
              <Button variant="outline" onClick={() => setSelectedSession(null)}>
                Fechar
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
