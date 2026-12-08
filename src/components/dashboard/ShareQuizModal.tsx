"use client";

import * as React from "react";
import { Check, Copy, ExternalLink, Globe, Code2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import type { QuizListItem } from "@/lib/quiz/types";

export function ShareQuizModal({
  quiz,
  onClose,
  onStatusChange,
}: {
  quiz: QuizListItem | null;
  onClose: () => void;
  onStatusChange: (quizId: string, newStatus: "published" | "draft") => void;
}) {
  const [copiedLink, setCopiedLink] = React.useState(false);
  const [copiedIframe, setCopiedIframe] = React.useState(false);
  const [publishing, setPublishing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  if (!quiz) return null;

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

  const publicUrl = `${origin}/q/${quiz.slug}`;
  const embedUrl = `${origin}/embed/${quiz.slug}`;
  const iframeSnippet = `<iframe src="${embedUrl}" width="100%" height="680" style="border:0;border-radius:16px;" allow="clipboard-write"></iframe>`;

  async function handleCopy(text: string, type: "link" | "iframe") {
    await navigator.clipboard.writeText(text);
    if (type === "link") {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } else {
      setCopiedIframe(true);
      setTimeout(() => setCopiedIframe(false), 2000);
    }
  }

  async function handleTogglePublish() {
    if (!quiz) return;
    setError(null);
    setPublishing(true);
    const action = quiz.status === "published" ? "unpublish" : "publish";
    try {
      const res = await fetch(`/api/quizzes/${quiz.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Erro ao atualizar publicação");
        return;
      }
      onStatusChange(quiz.id, data.status);
    } catch {
      setError("Erro de conexão ao atualizar status.");
    } finally {
      setPublishing(false);
    }
  }

  return (
    <Modal
      open={Boolean(quiz)}
      onClose={onClose}
      title={`Compartilhar: ${quiz.title}`}
      description="Publique seu quiz e compartilhe o link direto ou incorpore em sua página."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                quiz.status === "published"
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-amber-100 text-amber-700"
              }`}
            >
              <Globe className="h-4 w-4" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {quiz.status === "published"
                  ? "Quiz publicado e acessível"
                  : "Quiz em rascunho"}
              </p>
              <p className="text-xs text-slate-500">
                {quiz.status === "published"
                  ? "Visitantes já podem responder pelo link abaixo."
                  : "Publique para liberar o link público."}
              </p>
            </div>
          </div>

          <Button
            variant={quiz.status === "published" ? "outline" : "primary"}
            size="sm"
            loading={publishing}
            onClick={handleTogglePublish}
          >
            {quiz.status === "published" ? "Despublicar" : "Publicar agora"}
          </Button>
        </div>

        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
            Link público exclusivo
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={publicUrl}
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 font-mono"
            />
            <Button
              variant="outline"
              size="md"
              onClick={() => handleCopy(publicUrl, "link")}
            >
              {copiedLink ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600" />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copiar
                </>
              )}
            </Button>
            <a
              href={quiz.status === "published" ? publicUrl : `${publicUrl}?preview=1`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-slate-700 hover:bg-slate-50"
              title="Abrir em nova aba"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        </div>

        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
            <Code2 className="h-3.5 w-3.5" />
            Incorporar por iframe
          </label>
          <textarea
            readOnly
            rows={3}
            value={iframeSnippet}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 font-mono"
          />
          <div className="mt-2 flex justify-end">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => handleCopy(iframeSnippet, "iframe")}
            >
              {copiedIframe ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Código copiado
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copiar código iframe
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
