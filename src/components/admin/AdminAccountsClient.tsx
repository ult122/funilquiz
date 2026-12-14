"use client";

import * as React from "react";
import {
  ChevronDown,
  ChevronUp,
  LoaderCircle,
  Shield,
  Trash2,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";

interface AdminAccount {
  id: string;
  email: string;
  fullName: string | null;
  plan: "free" | "pro" | "business";
  planOverride: "free" | "pro" | "business" | null;
  role: "customer" | "administrator";
  accountStatus: "active" | "suspended";
  createdAt: string;
  bootstrapAdmin: boolean;
}

interface AccountDraft {
  planOverride: "inherit" | "free" | "pro" | "business";
  role: "customer" | "administrator";
  accountStatus: "active" | "suspended";
}

interface AdminQuiz {
  id: string;
  title: string;
  slug: string;
  status: string;
  views_count: number;
  total: number;
  completed: number;
}

interface AdminAnswer {
  question_title_snapshot: string;
  answer_text: string | null;
}

interface AdminSession {
  id: string;
  status: string;
  respondent_name: string | null;
  respondent_email: string | null;
  respondent_phone: string | null;
  last_activity_at: string;
  answered_count: number;
  total_questions: number;
  answers: AdminAnswer[];
}

function getErrorMessage(data: unknown, fallback: string) {
  if (
    data &&
    typeof data === "object" &&
    "error" in data &&
    typeof data.error === "string"
  ) {
    return data.error;
  }
  return fallback;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
  }).format(new Date(value));
}

export function AdminAccountsClient({
  initialAccounts,
  initialHasMore,
}: {
  initialAccounts: AdminAccount[];
  initialHasMore: boolean;
}) {
  const [accounts, setAccounts] =
    React.useState<AdminAccount[]>(initialAccounts);
  const [drafts, setDrafts] = React.useState<Record<string, AccountDraft>>(() =>
    Object.fromEntries(
      initialAccounts.map((account) => [
        account.id,
        {
          planOverride: account.planOverride ?? "inherit",
          role: account.role,
          accountStatus: account.accountStatus,
        },
      ])
    )
  );
  const [page, setPage] = React.useState(1);
  const [hasMore, setHasMore] = React.useState(initialHasMore);
  const [loading, setLoading] = React.useState(false);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [expandedAccount, setExpandedAccount] = React.useState<string | null>(
    null
  );
  const [quizzesByAccount, setQuizzesByAccount] = React.useState<
    Record<string, AdminQuiz[]>
  >({});
  const [expandedQuiz, setExpandedQuiz] = React.useState<string | null>(null);
  const [sessionsByQuiz, setSessionsByQuiz] = React.useState<
    Record<string, AdminSession[]>
  >({});
  const [sessionPages, setSessionPages] = React.useState<Record<string, number>>(
    {}
  );
  const [sessionsHaveMore, setSessionsHaveMore] = React.useState<
    Record<string, boolean>
  >({});
  const [error, setError] = React.useState<string | null>(null);

  async function loadAccounts(nextPage: number) {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/accounts?page=${nextPage}`);
      const data: unknown = await response.json();
      setError(null);
      if (!response.ok) {
        setError(getErrorMessage(data, "Não foi possível carregar as contas."));
        return;
      }

      const result = data as {
        accounts: AdminAccount[];
        hasMore: boolean;
      };
      setAccounts(result.accounts);
      setHasMore(result.hasMore);
      setDrafts((current) => ({
        ...current,
        ...Object.fromEntries(
          result.accounts.map((account) => [
            account.id,
            {
              planOverride: account.planOverride ?? "inherit",
              role: account.role,
              accountStatus: account.accountStatus,
            },
          ])
        ),
      }));
    } catch {
      setError("Não foi possível conectar ao painel administrativo.");
    } finally {
      setLoading(false);
    }
  }

  function updateDraft(
    accountId: string,
    field: keyof AccountDraft,
    value: string
  ) {
    setDrafts((current) => ({
      ...current,
      [accountId]: {
        ...current[accountId],
        [field]: value,
      },
    }));
  }

  async function saveAccount(account: AdminAccount) {
    const draft = drafts[account.id];
    if (!draft) return;
    if (
      draft.role === "administrator" &&
      account.role !== "administrator" &&
      !window.confirm(
        `Conceder acesso administrativo a ${account.email}? Essa pessoa poderá gerenciar todas as contas da plataforma.`
      )
    ) return;

    setBusyId(account.id);
    setError(null);
    const updates: {
      planOverride?: "free" | "pro" | "business" | null;
      role?: "customer" | "administrator";
      accountStatus?: "active" | "suspended";
    } = {};
    if (draft.planOverride !== (account.planOverride ?? "inherit")) {
      updates.planOverride = draft.planOverride === "inherit" ? null : draft.planOverride;
    }
    if (draft.role !== account.role) updates.role = draft.role;
    if (draft.accountStatus !== account.accountStatus) {
      updates.accountStatus = draft.accountStatus;
    }
    try {
      const response = await fetch(`/api/admin/accounts/${account.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const data: unknown = await response.json();
      if (!response.ok) {
        setError(getErrorMessage(data, "Não foi possível atualizar a conta."));
        return;
      }

      const updatedAccount = (data as { account: AdminAccount }).account;
      setAccounts((current) =>
        current.map((item) =>
          item.id === account.id
            ? {
                ...item,
                plan: updatedAccount.plan,
                planOverride: updatedAccount.planOverride,
                role: updatedAccount.role,
                accountStatus: updatedAccount.accountStatus,
              }
            : item
        )
      );
      setDrafts((current) => ({
        ...current,
        [account.id]: {
          planOverride: updatedAccount.planOverride ?? "inherit",
          role: updatedAccount.role,
          accountStatus: updatedAccount.accountStatus,
        },
      }));
    } catch {
      setError("Não foi possível conectar ao painel administrativo.");
    } finally {
      setBusyId(null);
    }
  }

  async function deleteAccount(account: AdminAccount) {
    if (account.role !== "customer" || account.bootstrapAdmin) return;

    const confirmed = window.confirm(
      `Excluir permanentemente a conta ${account.email}?\n\nEsta ação também apaga todos os quizzes, perguntas, respostas, sessões e imagens do cliente. Não pode ser desfeita.`
    );
    if (!confirmed) return;

    setBusyId(account.id);
    setError(null);
    try {
      const response = await fetch(`/api/admin/accounts/${account.id}`, {
        method: "DELETE",
      });
      const data: unknown = await response.json();
      if (!response.ok) {
        setError(getErrorMessage(data, "Não foi possível excluir a conta."));
        return;
      }

      setAccounts((current) =>
        current.filter((item) => item.id !== account.id)
      );
      setDrafts((current) => {
        const next = { ...current };
        delete next[account.id];
        return next;
      });
      setQuizzesByAccount((current) => {
        const next = { ...current };
        delete next[account.id];
        return next;
      });
      if (expandedAccount === account.id) setExpandedAccount(null);

      const nextPage = accounts.length === 1 && page > 1 ? page - 1 : page;
      setPage(nextPage);
      await loadAccounts(nextPage);
    } catch {
      setError("Não foi possível conectar ao painel administrativo.");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleAccount(account: AdminAccount) {
    if (expandedAccount === account.id) {
      setExpandedAccount(null);
      setExpandedQuiz(null);
      return;
    }

    setExpandedAccount(account.id);
    setExpandedQuiz(null);
    if (quizzesByAccount[account.id]) return;

    setBusyId(account.id);
    setError(null);
    try {
      const response = await fetch(
        `/api/admin/accounts/${account.id}/quizzes`
      );
      const data: unknown = await response.json();
      if (!response.ok) {
        setError(getErrorMessage(data, "Não foi possível carregar os quizzes."));
        return;
      }
      setQuizzesByAccount((current) => ({
        ...current,
        [account.id]: (data as { quizzes: AdminQuiz[] }).quizzes,
      }));
    } catch {
      setError("Não foi possível carregar os quizzes desta conta.");
    } finally {
      setBusyId(null);
    }
  }

  async function toggleQuiz(quiz: AdminQuiz) {
    if (expandedQuiz === quiz.id) {
      setExpandedQuiz(null);
      return;
    }

    setExpandedQuiz(quiz.id);
    if (sessionsByQuiz[quiz.id]) return;

    setBusyId(quiz.id);
    setError(null);
    try {
      const response = await fetch(
        `/api/admin/quizzes/${quiz.id}/participants?page=1`
      );
      const data: unknown = await response.json();
      if (!response.ok) {
        setError(getErrorMessage(data, "Não foi possível carregar as respostas."));
        return;
      }
      setSessionsByQuiz((current) => ({
        ...current,
        [quiz.id]: (data as { sessions: AdminSession[] }).sessions,
      }));
      setSessionPages((current) => ({ ...current, [quiz.id]: 1 }));
      setSessionsHaveMore((current) => ({
        ...current,
        [quiz.id]: (data as { hasMore: boolean }).hasMore,
      }));
    } catch {
      setError("Não foi possível carregar as respostas deste quiz.");
    } finally {
      setBusyId(null);
    }
  }

  async function loadMoreSessions(quiz: AdminQuiz) {
    const nextPage = (sessionPages[quiz.id] ?? 1) + 1;
    setBusyId(quiz.id);
    setError(null);
    try {
      const response = await fetch(
        `/api/admin/quizzes/${quiz.id}/participants?page=${nextPage}`
      );
      const data: unknown = await response.json();
      if (!response.ok) {
        setError(getErrorMessage(data, "Não foi possível carregar as respostas."));
        return;
      }

      const result = data as { sessions: AdminSession[]; hasMore: boolean };
      setSessionsByQuiz((current) => ({
        ...current,
        [quiz.id]: [...(current[quiz.id] ?? []), ...result.sessions],
      }));
      setSessionPages((current) => ({ ...current, [quiz.id]: nextPage }));
      setSessionsHaveMore((current) => ({
        ...current,
        [quiz.id]: result.hasMore,
      }));
    } catch {
      setError("Não foi possível carregar mais respostas deste quiz.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mx-auto max-w-[1440px] space-y-7 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#1d1d1f]">
            <Shield className="h-4 w-4" />
            Administração da plataforma
          </div>
          <h1 className="mt-2 text-[30px] font-semibold tracking-[-0.04em] text-[#1d1d1f]">
            Contas de clientes
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#6e6e73]">
            Conceda planos, promova administradores e gerencie o acesso; consulte
            quizzes e respostas de cada conta.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-2xl border border-[#e5e5ea] bg-white px-4 py-2.5 text-sm text-[#6e6e73] shadow-[0_2px_8px_rgba(20,20,25,0.025)]">
          <Users className="h-4 w-4" />
          {accounts.length} contas nesta página
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {error}
        </div>
      )}

      <section className="overflow-hidden rounded-[22px] border border-[#e5e5ea] bg-white shadow-[0_8px_24px_rgba(20,20,25,0.035)]">
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-slate-500">
            <LoaderCircle className="h-4 w-4 animate-spin" />
            Carregando contas...
          </div>
        ) : accounts.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">
            Nenhuma conta encontrada nesta página.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {accounts.map((account) => {
              const draft = drafts[account.id];
              const isExpanded = expandedAccount === account.id;
              const hasChanges = Boolean(
                draft && (
                  draft.planOverride !== (account.planOverride ?? "inherit") ||
                  draft.role !== account.role ||
                  draft.accountStatus !== account.accountStatus
                )
              );

              return (
                <article key={account.id} className="p-4 transition-colors hover:bg-[#ffffff] sm:p-5">
                  <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_150px_150px_180px_auto] lg:items-end">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#2b2b30]">
                        {account.fullName || "Sem nome cadastrado"}
                      </p>
                      <p className="truncate text-sm text-slate-500">
                        {account.email}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        Cadastro: {formatDate(account.createdAt)}
                      </p>
                    </div>

                    <label className="block text-xs font-medium text-slate-500">
                      Tipo de conta
                      <select
                        value={draft?.role ?? account.role}
                        disabled={account.bootstrapAdmin || busyId === account.id}
                        onChange={(event) =>
                          updateDraft(account.id, "role", event.target.value)
                        }
                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-800 disabled:bg-slate-50"
                      >
                        <option value="customer">Cliente</option>
                        <option value="administrator">Administrador</option>
                      </select>
                    </label>

                    <label className="block text-xs font-medium text-slate-500">
                      Acesso
                      <select
                        value={draft?.accountStatus ?? account.accountStatus}
                        disabled={account.bootstrapAdmin || busyId === account.id}
                        onChange={(event) =>
                          updateDraft(
                            account.id,
                            "accountStatus",
                            event.target.value
                          )
                        }
                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-800 disabled:bg-slate-50"
                      >
                        <option value="active">Ativo</option>
                        <option value="suspended">Suspenso</option>
                      </select>
                    </label>

                    <label className="block text-xs font-medium text-slate-500">
                      Plano concedido
                      <select
                        value={draft?.planOverride ?? account.planOverride ?? "inherit"}
                        disabled={busyId === account.id}
                        onChange={(event) =>
                          updateDraft(account.id, "planOverride", event.target.value)
                        }
                        className="mt-1 block w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm text-slate-800 disabled:bg-slate-50"
                      >
                        <option value="inherit">Automático ({account.plan})</option>
                        <option value="free">Free (manual)</option>
                        <option value="pro">Pro (manual)</option>
                        <option value="business">Business (manual)</option>
                      </select>
                      <span className="mt-1 block text-[11px] font-normal leading-4 text-slate-400">
                        Plano manual concede acesso sem alterar a cobrança do Mercado Pago.
                      </span>
                    </label>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        onClick={() => void saveAccount(account)}
                        loading={busyId === account.id}
                        disabled={!hasChanges || busyId === account.id}
                      >
                        Salvar
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void toggleAccount(account)}
                        loading={busyId === account.id && isExpanded}
                      >
                        {isExpanded ? "Ocultar" : "Ver quizzes"}
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </Button>
                      {account.role === "customer" && !account.bootstrapAdmin && (
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => void deleteAccount(account)}
                          loading={busyId === account.id}
                          aria-label={`Excluir cliente ${account.email}`}
                        >
                          <Trash2 className="h-4 w-4" />
                          Excluir cliente
                        </Button>
                      )}
                    </div>
                  </div>

                  {account.bootstrapAdmin && (
                    <p className="mt-2 text-xs text-blue-700">
                      Conta administradora inicial — não pode ser suspensa ou
                      rebaixada pelo painel.
                    </p>
                  )}
                  {account.role === "administrator" &&
                    !account.bootstrapAdmin && (
                      <p className="mt-2 text-xs text-slate-400">
                        Mantenha pelo menos um administrador ativo.
                      </p>
                    )}

                  {isExpanded && (
                    <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                      {!quizzesByAccount[account.id] ? (
                        <p className="text-sm text-slate-500">
                          Carregando quizzes...
                        </p>
                      ) : quizzesByAccount[account.id].length === 0 ? (
                        <p className="text-sm text-slate-500">
                          Esta conta ainda não criou quizzes.
                        </p>
                      ) : (
                        quizzesByAccount[account.id].map((quiz) => (
                          <div
                            key={quiz.id}
                            className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                          >
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                              <div>
                                <h2 className="font-semibold text-slate-900">
                                  {quiz.title}
                                </h2>
                                <p className="mt-1 text-xs text-slate-500">
                                  {quiz.status === "published"
                                    ? "Publicado"
                                    : "Rascunho"}{" "}
                                  · {quiz.views_count} visualizações ·{" "}
                                  {quiz.completed}/{quiz.total} sessões concluídas
                                </p>
                              </div>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => void toggleQuiz(quiz)}
                                loading={busyId === quiz.id}
                              >
                                {expandedQuiz === quiz.id
                                  ? "Ocultar respostas"
                                  : "Ver respostas"}
                              </Button>
                            </div>

                            {expandedQuiz === quiz.id && (
                              <div className="mt-4 space-y-3">
                                {!sessionsByQuiz[quiz.id] ? (
                                  <p className="text-sm text-slate-500">
                                    Carregando respostas...
                                  </p>
                                ) : sessionsByQuiz[quiz.id].length === 0 ? (
                                  <p className="text-sm text-slate-500">
                                    Ainda não há participantes neste quiz.
                                  </p>
                                ) : (
                                  sessionsByQuiz[quiz.id].map((session) => (
                                    <section
                                      key={session.id}
                                      className="rounded-lg border border-slate-200 bg-white p-3"
                                    >
                                      <div className="flex flex-wrap justify-between gap-2 text-sm">
                                        <span className="font-medium text-slate-800">
                                          {session.respondent_name ||
                                            session.respondent_email ||
                                            session.respondent_phone ||
                                            "Participante"}
                                        </span>
                                        <span className="text-xs text-slate-500">
                                          {session.status} ·{" "}
                                          {formatDate(session.last_activity_at)}
                                        </span>
                                      </div>
                                      {session.respondent_email && (
                                        <p className="mt-1 text-xs text-slate-500">
                                          {session.respondent_email}
                                        </p>
                                      )}
                                      {session.respondent_phone && (
                                        <p className="mt-1 text-xs text-slate-500">
                                          {session.respondent_phone}
                                        </p>
                                      )}
                                      {session.answers.length > 0 ? (
                                        <dl className="mt-3 space-y-2">
                                          {session.answers.map((answer, index) => (
                                            <div
                                              key={`${session.id}-${index}`}
                                              className="border-t border-slate-100 pt-2"
                                            >
                                              <dt className="text-xs font-medium text-slate-500">
                                                {answer.question_title_snapshot}
                                              </dt>
                                              <dd className="mt-0.5 whitespace-pre-wrap text-sm text-slate-800">
                                                {answer.answer_text || "—"}
                                              </dd>
                                            </div>
                                          ))}
                                        </dl>
                                      ) : (
                                        <p className="mt-2 text-xs text-slate-400">
                                          Nenhuma resposta salva.
                                        </p>
                                      )}
                                    </section>
                                  ))
                                )}
                                {sessionsHaveMore[quiz.id] && (
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    loading={busyId === quiz.id}
                                    onClick={() => void loadMoreSessions(quiz)}
                                  >
                                    Carregar mais respostas
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      <div className="flex items-center justify-end gap-3">
        <Button
          variant="secondary"
          size="sm"
          disabled={page === 1 || loading}
          onClick={() => {
            const nextPage = Math.max(1, page - 1);
            setPage(nextPage);
            void loadAccounts(nextPage);
          }}
        >
          Página anterior
        </Button>
        <span className="text-sm text-slate-500">Página {page}</span>
        <Button
          variant="secondary"
          size="sm"
          disabled={!hasMore || loading}
          onClick={() => {
            const nextPage = page + 1;
            setPage(nextPage);
            void loadAccounts(nextPage);
          }}
        >
          Próxima página
        </Button>
      </div>
    </div>
  );
}
