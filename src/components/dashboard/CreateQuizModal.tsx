"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Sparkles, FileText, ArrowRight, Check } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { QUIZ_TEMPLATES } from "@/lib/quiz/templates";

export function CreateQuizModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [selectedTemplateId, setSelectedTemplateId] = React.useState(
    QUIZ_TEMPLATES[0].id
  );
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Informe um nome para o seu quiz.");
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/quizzes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          templateId: selectedTemplateId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Erro ao criar quiz");
        return;
      }

      onClose();
      setTitle("");
      router.push(`/quizzes/${data.quiz.id}/edit`);
    } catch {
      setError("Falha de rede ao criar quiz. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Criar novo quiz"
      description="Escolha um modelo pronto ou comece do zero em segundos."
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleCreate} className="space-y-5">
        <div>
          <label
            htmlFor="quiz-title"
            className="block text-sm font-medium text-slate-700 mb-1.5"
          >
            Nome do quiz
          </label>
          <input
            id="quiz-title"
            type="text"
            autoFocus
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex.: Diagnóstico de Vendas 2026"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <div>
          <span className="block text-sm font-medium text-slate-700 mb-2">
            Escolha um modelo inicial
          </span>
          <div className="grid gap-3 sm:grid-cols-3">
            {QUIZ_TEMPLATES.map((tpl) => {
              const selected = tpl.id === selectedTemplateId;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedTemplateId(tpl.id)}
                  className={`relative flex flex-col items-start rounded-xl border p-4 text-left transition-all cursor-pointer ${
                    selected
                      ? "border-blue-600 bg-blue-50/50 ring-2 ring-blue-500/20"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  {selected && (
                    <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-wide text-blue-600">
                    {tpl.id === "blank" ? (
                      <FileText className="h-3.5 w-3.5" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5" />
                    )}
                    {tpl.category}
                  </span>
                  <h3 className="mt-2 text-sm font-semibold text-slate-900 pr-5">
                    {tpl.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 line-clamp-3">
                    {tpl.description}
                  </p>
                  <span className="mt-3 text-[11px] font-medium text-slate-400">
                    {tpl.questions.length} pergunta(s) · ~{tpl.estimatedMinutes} min
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <p className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-3 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={loading}>
            Criar e abrir editor
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </Modal>
  );
}
