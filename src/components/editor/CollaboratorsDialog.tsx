"use client";

import * as React from "react";
import { Copy, LoaderCircle, Trash2, UserPlus, X } from "lucide-react";

type Collaborator = { id: string; email: string; created_at: string };

export function CollaboratorsDialog({ quizId, onClose }: { quizId: string; onClose: () => void }) {
  const [email, setEmail] = React.useState("");
  const [collaborators, setCollaborators] = React.useState<Collaborator[]>([]);
  const [editorUrl, setEditorUrl] = React.useState(`/quizzes/${quizId}/edit`);
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [message, setMessage] = React.useState("");

  React.useEffect(() => {
    let active = true;
    fetch(`/api/quizzes/${quizId}/collaborators`).then(async (response) => {
      const data = await response.json();
      if (!active) return;
      if (!response.ok) setMessage(data.error ?? "Não foi possível carregar a lista.");
      else {
        setCollaborators(data.collaborators ?? []);
        setEditorUrl(data.editorUrl ?? `/quizzes/${quizId}/edit`);
      }
    }).catch(() => active && setMessage("Falha de conexão com o servidor.")).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [quizId]);

  async function invite(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/quizzes/${quizId}/collaborators`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }),
      });
      const data = await response.json();
      if (!response.ok) { setMessage(data.error ?? "Não foi possível compartilhar o quiz."); return; }
      setCollaborators((items) => [...items, data.collaborator]);
      setEmail("");
      setMessage("Acesso concedido. Compartilhe o link do editor com essa pessoa.");
    } catch { setMessage("Falha de conexão com o servidor."); }
    finally { setBusy(false); }
  }

  async function remove(id: string) {
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/quizzes/${quizId}/collaborators?collaboratorId=${encodeURIComponent(id)}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) { setMessage(data.error ?? "Não foi possível remover o acesso."); return; }
      setCollaborators((items) => items.filter((item) => item.id !== id));
    } catch { setMessage("Falha de conexão com o servidor."); }
    finally { setBusy(false); }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(new URL(editorUrl, window.location.origin).toString());
      setMessage("Link do editor copiado.");
    } catch { setMessage("Não foi possível copiar o link."); }
  }

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/35 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="collab-title" className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div><h2 id="collab-title" className="text-xl font-semibold tracking-tight">Edição compartilhada</h2><p className="mt-1 text-sm leading-5 text-[#6e6e73]">Convide pelo e-mail da conta do colaborador e envie o link do editor. A pessoa precisa entrar com esse mesmo e-mail.</p></div>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Fechar"><X className="h-4 w-4" /></button>
        </div>
        <form onSubmit={(event) => void invite(event)} className="mt-5 flex gap-2">
          <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="colaborador@email.com" className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-slate-400" />
          <button disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-[#1d1d1f] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><UserPlus className="h-4 w-4" />Convidar</button>
        </form>
        <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-3"><h3 className="text-sm font-semibold">Pessoas com acesso</h3>{loading && <LoaderCircle className="h-4 w-4 animate-spin text-slate-400" />}</div>
          {!loading && collaborators.length === 0 ? <p className="mt-3 text-sm text-slate-500">Nenhum colaborador ainda.</p> : <ul className="mt-2 divide-y divide-slate-200">{collaborators.map((item) => <li key={item.id} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span className="truncate">{item.email}</span><button type="button" disabled={busy} onClick={() => void remove(item.id)} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-50" aria-label={`Remover ${item.email}`}><Trash2 className="h-4 w-4" /></button></li>)}</ul>}
        </div>
        <button type="button" onClick={() => void copyLink()} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium hover:bg-slate-50"><Copy className="h-4 w-4" />Copiar link para enviar aos colaboradores</button>
        {message && <p role="status" className="mt-3 text-sm text-slate-600">{message}</p>}
      </section>
    </div>
  );
}
