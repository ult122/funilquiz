"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Sparkles, FileText, ArrowRight, Check, Bot, PanelsTopLeft } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { QUIZ_TEMPLATES } from "@/lib/quiz/templates";

export function CreateQuizModal({
  open,
  onClose,
  isAdministrator = false,
}: {
  open: boolean;
  onClose: () => void;
  isAdministrator?: boolean;
}) {
  const router = useRouter();
  const [title, setTitle] = React.useState("");
  const [creationMode, setCreationMode] = React.useState<"manual" | "ai" | "visual">(isAdministrator ? "manual" : "visual");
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
          templateId: creationMode === "ai" ? "blank" : selectedTemplateId,
          creationMode: isAdministrator ? creationMode : "visual",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Erro ao criar quiz");
        return;
      }

      onClose();
      setTitle("");
      setCreationMode("manual");
      const effectiveMode = isAdministrator ? creationMode : "visual";
      router.push(effectiveMode === "ai" ? `/quizzes/${data.quiz.id}/ai` : effectiveMode === "visual" ? `/quizzes/${data.quiz.id}/visual` : `/quizzes/${data.quiz.id}/edit`);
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
            className="w-full rounded-xl border border-[#e5e5ea] bg-[#ffffff] px-3.5 py-3 text-sm text-[#1d1d1f] outline-none transition-[border-color,box-shadow] placeholder:text-[#a0aaa4] focus:border-[#a4a4aa] focus:ring-4 focus:ring-[#1d1d1f]/10"
          />
        </div>

        <fieldset>
          <legend className="mb-2 block text-sm font-medium text-slate-700">
            Como deseja criar?
          </legend>
          <div className={`grid gap-3 ${isAdministrator ? "sm:grid-cols-3" : "sm:grid-cols-1"}`}>
            {isAdministrator && <>
            <button
              type="button"
              aria-pressed={creationMode === "manual"}
              onClick={() => setCreationMode("manual")}
              className={`flex min-h-20 items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${creationMode === "manual" ? "border-[#c8c8ce] bg-[#f3f3f5] ring-2 ring-[#1d1d1f]/10" : "border-[#e5e5ea] bg-white hover:bg-slate-50"}`}
            >
              <FileText className="mt-0.5 h-5 w-5 shrink-0 text-slate-600" />
              <span>
                <span className="block text-sm font-semibold text-slate-900">Criar manualmente</span>
                <span className="mt-1 block text-xs leading-4 text-slate-500">Escolha um modelo e monte o quiz no editor.</span>
              </span>
            </button>
            <button
              type="button"
              aria-pressed={creationMode === "ai"}
              onClick={() => setCreationMode("ai")}
              className={`flex min-h-20 items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${creationMode === "ai" ? "border-violet-300 bg-violet-50 ring-2 ring-violet-600/10" : "border-[#e5e5ea] bg-white hover:bg-slate-50"}`}
            >
              <Bot className="mt-0.5 h-5 w-5 shrink-0 text-violet-700" />
              <span>
                <span className="block text-sm font-semibold text-slate-900">Quiz com IA</span>
                <span className="mt-1 block text-xs leading-4 text-slate-500">Sua IA organiza as perguntas e imagens e monta o design.</span>
              </span>
            </button>
            </>}
            <button
              type="button"
              aria-pressed={creationMode === "visual"}
              onClick={() => setCreationMode("visual")}
              className={`flex min-h-20 items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${creationMode === "visual" ? "border-sky-300 bg-sky-50 ring-2 ring-sky-600/10" : "border-[#e5e5ea] bg-white hover:bg-slate-50"}`}
            >
              <PanelsTopLeft className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" />
              <span>
                <span className="block text-sm font-semibold text-slate-900">Editor visual</span>
                <span className="mt-1 block text-xs leading-4 text-slate-500">Arraste textos, imagens e tabelas para a página.</span>
              </span>
            </button>
          </div>
        </fieldset>

        {(isAdministrator ? creationMode !== "ai" : true) ? <div>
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
                      ? "border-[#c8c8ce] bg-[#f3f3f5] ring-2 ring-[#1d1d1f]/10"
                      : "border-[#e5e5ea] bg-white hover:border-[#c8c8ce]"
                  }`}
                >
                  {selected && (
                    <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-[#1d1d1f] text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#1d1d1f]">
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
          {(creationMode === "visual" || !isAdministrator) && <p className="mt-2 text-xs leading-5 text-slate-500">Você poderá reorganizar cada etapa e personalizar os blocos no editor visual.</p>}
        </div> : (
          <div className="flex items-start gap-3 rounded-xl border border-violet-200 bg-violet-50/70 p-3.5 text-sm text-violet-950">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="text-xs leading-5">Você fornece as perguntas e as imagens à IA que já usa. Ela prepara a organização e o visual do quiz; depois você confere tudo no construtor antes de publicar.</p>
          </div>
        )}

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
            {creationMode === "ai" ? "Continuar com Quiz com IA" : creationMode === "visual" ? "Criar e abrir editor visual" : "Criar e abrir editor"}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </form>
    </Modal>
  );
}
