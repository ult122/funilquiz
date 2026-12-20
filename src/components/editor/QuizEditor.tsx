"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { arrayMove } from "@dnd-kit/sortable";
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Eye,
  Globe,
  Users,
  Check,
  Loader2,
  AlertCircle,
  GitBranch,
  PanelsTopLeft,
  Maximize2,
  Minimize2,
} from "lucide-react";
import {
  QUESTION_TYPE_META,
  type QuestionType,
  type QuizBreakdownScreen,
  type QuizQuestion,
  type QuizRecord,
  type QuizSettingsConfig,
  type QuizThemeConfig,
} from "@/lib/quiz/types";
import { Button } from "@/components/ui/Button";
import { QuestionSidebar, type EditorSelection } from "./QuestionSidebar";
import { EditorCanvas } from "./EditorCanvas";
import { PropertiesPanel } from "./PropertiesPanel";
import { QuizFlowCanvas } from "./QuizFlowCanvas";
import { CollaboratorsDialog } from "./CollaboratorsDialog";
import { remapAnswerVariableOutputs } from "@/lib/quiz/answerVariables";

interface EditorSnapshot {
  title: string;
  slug: string;
  theme: QuizThemeConfig;
  settings: QuizSettingsConfig;
  questions: QuizQuestion[];
}

export function QuizEditor({
  initialQuiz,
  initialQuestions,
  canManageCollaborators = false,
  canUseTracking = true,
  canViewParticipants = true,
  canManageDomains = true,
  isAdministrator = false,
}: {
  initialQuiz: QuizRecord;
  initialQuestions: QuizQuestion[];
  canManageCollaborators?: boolean;
  canUseTracking?: boolean;
  canViewParticipants?: boolean;
  canManageDomains?: boolean;
  isAdministrator?: boolean;
}) {
  const router = useRouter();
  const initialState: EditorSnapshot = {
    title: initialQuiz.title,
    slug: initialQuiz.slug,
    theme: initialQuiz.theme_config,
    settings: initialQuiz.settings_config,
    questions: initialQuestions,
  };

  const [present, setPresent] = React.useState<EditorSnapshot>(initialState);
  const [past, setPast] = React.useState<EditorSnapshot[]>([]);
  const [future, setFuture] = React.useState<EditorSnapshot[]>([]);
  const [status, setStatus] = React.useState(initialQuiz.status);
  const [editorMode, setEditorMode] = React.useState<"simple" | "flow">("simple");
  const [isToolsCollapsed, setIsToolsCollapsed] = React.useState(false);
  const [isPropertiesCollapsed, setIsPropertiesCollapsed] = React.useState(false);
  const [isFlowDarkMode, setIsFlowDarkMode] = React.useState(false);
  const [isFlowFullscreen, setIsFlowFullscreen] = React.useState(false);
  const [fullscreenNotice, setFullscreenNotice] = React.useState<string | null>(
    null
  );

  const [selection, setSelection] = React.useState<EditorSelection>(() =>
    initialQuestions[0]
      ? { kind: "question", questionId: initialQuestions[0].id }
      : { kind: "welcome" }
  );

  const [saveState, setSaveState] = React.useState<
    "saved" | "saving" | "dirty" | "error"
  >("saved");
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [publishing, setPublishing] = React.useState(false);
  const [collaboratorsOpen, setCollaboratorsOpen] = React.useState(false);
  const [bannerMsg, setBannerMsg] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const isFirstRender = React.useRef(true);

  const commitChange = React.useCallback(
    (updater: (curr: EditorSnapshot) => EditorSnapshot) => {
      setPresent((curr) => {
        const next = updater(curr);
        setPast((p) => [...p.slice(-29), curr]);
        setFuture([]);
        setSaveState("dirty");
        return next;
      });
    },
    []
  );

  const enterFlowFullscreen = React.useCallback(async () => {
    setFullscreenNotice(null);
    setIsFlowFullscreen(true);
    if (
      !document.fullscreenEnabled ||
      !document.documentElement.requestFullscreen
    ) {
      setFullscreenNotice(
        "Seu navegador não liberou a tela cheia; o editor foi expandido dentro da janela."
      );
      return;
    }

    try {
      await document.documentElement.requestFullscreen();
    } catch (error) {
      setFullscreenNotice(
        error instanceof Error
          ? `Não foi possível ativar a tela cheia: ${error.message}`
          : "Não foi possível ativar a tela cheia do navegador."
      );
    }
  }, []);

  const exitFlowFullscreen = React.useCallback(async () => {
    setFullscreenNotice(null);
    if (!document.fullscreenElement) {
      setIsFlowFullscreen(false);
      return;
    }
    try {
      await document.exitFullscreen();
    } catch (error) {
      setFullscreenNotice(
        error instanceof Error
          ? `Não foi possível sair da tela cheia: ${error.message}`
          : "Não foi possível sair da tela cheia do navegador."
      );
    }
  }, []);

  const undo = React.useCallback(() => {
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setFuture((f) => [present, ...f]);
      setPresent(previous);
      setSaveState("dirty");
      return p.slice(0, -1);
    });
  }, [present]);

  const redo = React.useCallback(() => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setPast((p) => [...p, present]);
      setPresent(next);
      setSaveState("dirty");
      return f.slice(1);
    });
  }, [present]);

  // Atalhos de teclado Ctrl+Z / Ctrl+Y
  React.useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo]);

  React.useEffect(() => {
    if (!isFlowFullscreen) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !document.fullscreenElement) {
        setIsFlowFullscreen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFlowFullscreen]);

  React.useEffect(() => {
    function syncFullscreenState() {
      setIsFlowFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", syncFullscreenState);
    return () =>
      document.removeEventListener("fullscreenchange", syncFullscreenState);
  }, []);

  // Salvamento automático debounced
  const saveDraft = React.useCallback(
    async (snapshot: EditorSnapshot): Promise<boolean> => {
      setSaveState("saving");
      setSaveError(null);
      try {
        const res = await fetch(`/api/quizzes/${initialQuiz.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: snapshot.title,
            slug: snapshot.slug,
            theme_config: snapshot.theme,
            settings_config: snapshot.settings,
            inactivity_timeout_minutes:
              snapshot.settings.inactivityTimeoutMinutes,
            questions: snapshot.questions,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => null);
          const message =
            typeof data?.error === "string"
              ? data.error
              : `O servidor respondeu com o status ${res.status}.`;
          setSaveError(message);
          setSaveState("error");
          setBannerMsg({ type: "error", text: `Não foi possível salvar o quiz: ${message}` });
          return false;
        }
        setSaveState("saved");
        setSaveError(null);
        setBannerMsg((current) => current?.type === "error" ? null : current);
        return true;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Falha de conexão com o servidor.";
        setSaveError(message);
        setSaveState("error");
        setBannerMsg({ type: "error", text: `Não foi possível salvar o quiz: ${message}` });
        return false;
      }
    },
    [initialQuiz.id]
  );

  const openVisualEditor = React.useCallback(async () => {
    if (await saveDraft(present)) {
      router.push(`/quizzes/${initialQuiz.id}/visual`);
    }
  }, [initialQuiz.id, present, router, saveDraft]);

  React.useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void saveDraft(present);
    }, 900);
    return () => clearTimeout(timer);
  }, [present, saveDraft]);

  function handleAddQuestion(type: QuestionType) {
    const meta = QUESTION_TYPE_META[type];
    const newId = crypto.randomUUID();
    const newQuestion: QuizQuestion = {
      id: newId,
      quiz_id: initialQuiz.id,
      position: present.questions.length,
      type,
      title: `Nova pergunta (${meta.shortLabel})`,
      description: null,
      required: true,
      media_url: null,
      validation_config: {},
      appearance_config: {},
      behavior_config: {},
      options: meta.hasOptions
        ? [
            {
              id: crypto.randomUUID(),
              question_id: newId,
              position: 0,
              label: "Opção 1",
              value: "opcao_1",
              image_url: null,
              score: 0,
              next_question_id: null,
            },
            {
              id: crypto.randomUUID(),
              question_id: newId,
              position: 1,
              label: "Opção 2",
              value: "opcao_2",
              image_url: null,
              score: 0,
              next_question_id: null,
            },
          ]
        : [],
    };

    commitChange((curr) => ({
      ...curr,
      questions: [...curr.questions, newQuestion],
    }));
    setSelection({ kind: "question", questionId: newId });
  }

  function handleAddBreakdown() {
    const selectedScreen =
      selection.kind === "breakdown"
        ? present.settings.breakdowns.find(
            (screen) => screen.id === selection.breakdownId
          )
        : null;
    const newScreen: QuizBreakdownScreen = {
      id: crypto.randomUUID(),
      title: "Breaking down",
      description: "",
      imageUrl: null,
      buttonText: "Continuar",
      afterQuestionId:
        selectedScreen
          ? selectedScreen.afterQuestionId
          : selection.kind === "question"
            ? selection.questionId
            : present.questions[present.questions.length - 1]?.id ?? null,
    };

    commitChange((curr) => ({
      ...curr,
      settings: {
        ...curr.settings,
        breakdowns: [...curr.settings.breakdowns, newScreen],
      },
    }));
    setSelection({ kind: "breakdown", breakdownId: newScreen.id });
  }

  function handleDeleteBreakdown(id: string) {
    const deletedScreen = present.settings.breakdowns.find(
      (screen) => screen.id === id
    );
    commitChange((curr) => ({
      ...curr,
      settings: {
        ...curr.settings,
        breakdowns: curr.settings.breakdowns.filter(
          (screen) => screen.id !== id
        ),
      },
    }));
    if (selection.kind === "breakdown" && selection.breakdownId === id) {
      setSelection(
        deletedScreen?.afterQuestionId
          ? { kind: "question", questionId: deletedScreen.afterQuestionId }
          : { kind: "welcome" }
      );
    }
  }

  function handleDuplicateQuestion(id: string) {
    const source = present.questions.find((q) => q.id === id);
    if (!source) return;
    const newId = crypto.randomUUID();
    const optionIdMap = new Map<string, string>();
    const clonedOptions = source.options.map((o) => {
      const nextOptionId = crypto.randomUUID();
      optionIdMap.set(o.id, nextOptionId);
      return {
        ...o,
        id: nextOptionId,
        question_id: newId,
      };
    });
    const remappedOutputs = remapAnswerVariableOutputs(
      source.appearance_config.answerVariableOutputs,
      optionIdMap
    );
    const cloned: QuizQuestion = {
      ...source,
      id: newId,
      title: `${source.title} (Cópia)`,
      appearance_config: {
        ...source.appearance_config,
        ...(remappedOutputs
          ? { answerVariableOutputs: remappedOutputs }
          : {}),
      },
      options: clonedOptions,
    };
    const idx = present.questions.findIndex((q) => q.id === id);
    commitChange((curr) => {
      const nextList = [...curr.questions];
      nextList.splice(idx + 1, 0, cloned);
      return {
        ...curr,
        questions: nextList.map((q, i) => ({ ...q, position: i })),
      };
    });
    setSelection({ kind: "question", questionId: newId });
  }

  function handleDuplicateBreakdown(id: string) {
    const source = present.settings.breakdowns.find((screen) => screen.id === id);
    if (!source) return;
    const newId = crypto.randomUUID();
    const extraTextIds = new Map(
      (source.extraTexts ?? []).map((item) => [item.id, crypto.randomUUID()])
    );
    const extraImageIds = new Map(
      (source.extraImages ?? []).map((item) => [item.id, crypto.randomUUID()])
    );
    const columnBlockIds = new Map(
      (source.columnBlocks ?? []).map((block) => [block.id, crypto.randomUUID()])
    );
    const cloned: QuizBreakdownScreen = {
      ...source,
      id: newId,
      title: `${source.title} (Cópia)`,
      extraTexts: source.extraTexts?.map((item) => ({
        ...item,
        id: extraTextIds.get(item.id)!,
      })),
      extraImages: source.extraImages?.map((item) => ({
        ...item,
        id: extraImageIds.get(item.id)!,
      })),
      columnBlocks: source.columnBlocks?.map((block) => ({
        ...block,
        id: columnBlockIds.get(block.id)!,
        items: block.items.map((item) => ({ ...item, id: crypto.randomUUID() })),
      })),
      contentOrder: source.contentOrder?.map((key) => {
        if (key.startsWith("text:")) {
          const nextId = extraTextIds.get(key.slice(5));
          return nextId ? `text:${nextId}` : key;
        }
        if (key.startsWith("extra-image:")) {
          const nextId = extraImageIds.get(key.slice(12));
          return nextId ? `extra-image:${nextId}` : key;
        }
        if (key.startsWith("columns:")) {
          const nextId = columnBlockIds.get(key.slice(8));
          return nextId ? `columns:${nextId}` : key;
        }
        return key;
      }),
    };
    commitChange((curr) => {
      const breakdowns = [...curr.settings.breakdowns];
      const sourceIndex = breakdowns.findIndex((screen) => screen.id === id);
      breakdowns.splice(sourceIndex + 1, 0, cloned);
      return {
        ...curr,
        settings: { ...curr.settings, breakdowns },
      };
    });
    setSelection({ kind: "breakdown", breakdownId: newId });
  }

  function handleDeleteQuestion(id: string) {
    commitChange((curr) => {
      const removedIndex = curr.questions.findIndex((question) => question.id === id);
      const previousQuestionId =
        removedIndex > 0 ? curr.questions[removedIndex - 1]?.id ?? null : null;
      const filtered = curr.questions
        .filter((q) => q.id !== id)
        .map((q, i) => ({
          ...q,
          position: i,
          options: q.options.map((option) =>
            option.next_question_id === id
              ? { ...option, next_question_id: null }
              : option
          ),
        }));
      return {
        ...curr,
        questions: filtered,
        settings: {
          ...curr.settings,
          breakdowns: curr.settings.breakdowns.map((screen) =>
            screen.afterQuestionId === id
              ? { ...screen, afterQuestionId: previousQuestionId }
              : screen
          ),
        },
      };
    });
    if (selection.kind === "question" && selection.questionId === id) {
      setSelection({ kind: "welcome" });
    }
  }

  function handleReorderFlow(activeId: string, overId: string) {
    commitChange((curr) => {
      const items = [
        ...curr.settings.breakdowns
          .filter((screen) => screen.afterQuestionId === null)
          .map((screen) => ({ id: `breakdown:${screen.id}`, kind: "breakdown" as const, screen })),
        ...curr.questions.flatMap((question) => [
          { id: question.id, kind: "question" as const, question },
          ...curr.settings.breakdowns
            .filter((screen) => screen.afterQuestionId === question.id)
            .map((screen) => ({ id: `breakdown:${screen.id}`, kind: "breakdown" as const, screen })),
        ]),
        ...curr.settings.breakdowns
          .filter((screen) => screen.afterQuestionId !== null && !curr.questions.some((question) => question.id === screen.afterQuestionId))
          .map((screen) => ({ id: `breakdown:${screen.id}`, kind: "breakdown" as const, screen })),
      ];
      const oldIndex = items.findIndex((item) => item.id === activeId);
      const newIndex = overId === "flow-end"
        ? items.length
        : items.findIndex((item) => item.id === overId);
      if (oldIndex === -1 || newIndex === -1) return curr;
      const reordered = arrayMove(items, oldIndex, newIndex);
      let afterQuestionId: string | null = null;
      const questions: QuizQuestion[] = [];
      const breakdowns = reordered.flatMap((item) => {
        if (item.kind === "question") {
          afterQuestionId = item.question.id;
          questions.push(item.question);
          return [];
        }
        return [{ ...item.screen, afterQuestionId }];
      });
      return {
        ...curr,
        questions: questions.map((question, position) => ({ ...question, position })),
        settings: { ...curr.settings, breakdowns },
      };
    });
  }

  async function handlePublish() {
    setBannerMsg(null);
    setPublishing(true);
    try {
      const saved = await saveDraft(present);
      if (!saved) {
        setBannerMsg({
          type: "error",
          text: "Não foi possível salvar as alterações. Verifique a conexão e tente publicar novamente.",
        });
        return;
      }

      const res = await fetch(`/api/quizzes/${initialQuiz.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "publish" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBannerMsg({
          type: "error",
          text: data.error ?? "Erro ao publicar quiz",
        });
        return;
      }
      setStatus("published");
      setBannerMsg({
        type: "success",
        text: `Versão v${data.versionNumber} publicada em /q/${data.slug}!`,
      });
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div
      className={`flex flex-col overflow-hidden bg-[#f5f5f7] ${
        isFlowFullscreen
          ? "fixed inset-0 z-[100] h-dvh w-screen"
          : "h-[calc(100dvh-68px)] min-h-[560px]"
      }`}
    >
      {isFlowFullscreen ? (
        <div className="glass-toolbar relative flex shrink-0 items-center justify-between gap-3 border-x-0 border-t-0 border-b-black/[0.06] px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <GitBranch className="h-4 w-4 shrink-0 text-[#1d1d1f]" />
            <span className="text-sm font-semibold text-[#2b2b30]">
              Fluxo avançado
            </span>
            <span className="truncate text-xs text-slate-500">
              {present.title}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-slate-500 sm:inline-flex sm:items-center sm:gap-1">
              {saveState === "saving" && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1d1d1f]" />}
              {saveState === "saved" && <Check className="h-3.5 w-3.5 text-emerald-700" />}
              {saveState === "error" ? "Erro ao salvar" : saveState === "dirty" ? "Alterações pendentes" : saveState === "saving" ? "Salvando..." : "Salvo"}
            </span>
            <button
              type="button"
              onClick={() => void exitFlowFullscreen()}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/70 px-4 text-xs font-medium text-[#5b5b61] transition-colors hover:bg-white"
            >
              <Minimize2 className="h-4 w-4" />
              Sair da tela cheia
            </button>
          </div>
          {fullscreenNotice && (
            <p
              role="alert"
              className="absolute left-4 top-full z-10 rounded-b-xl border border-amber-100 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-800"
            >
              {fullscreenNotice}
            </p>
          )}
        </div>
      ) : (
      <>
      {/* Barra superior do Editor */}
      <div className="glass-toolbar relative z-20 flex flex-wrap items-center justify-between gap-3 border-x-0 border-t-0 border-b-black/[0.06] px-3 py-2.5 sm:px-5">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-black/[0.08] bg-white/60 text-[#6e6e73] transition-colors hover:bg-white"
            title="Voltar ao Dashboard"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <input
            type="text"
            value={present.title}
            onChange={(e) =>
              commitChange((c) => ({ ...c, title: e.target.value }))
            }
            className="min-w-[120px] max-w-[42vw] truncate rounded-xl border border-transparent bg-transparent px-2 py-1.5 text-sm font-semibold tracking-[-0.025em] text-[#1d1d1f] outline-none transition-colors hover:border-black/[0.08] focus:border-black/20 sm:min-w-[160px] sm:max-w-xs"
          />
          <span className="hidden md:inline-flex items-center gap-1 text-xs text-slate-500">
            {saveState === "saving" && (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#1d1d1f]" />
                Salvando...
              </>
            )}
            {saveState === "saved" && (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" />
                Salvo
              </>
            )}
            {saveState === "dirty" && "Alterações pendentes..."}
            {saveState === "error" && (
              <span className="text-rose-600 inline-flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5" />
                <span title={saveError ?? undefined}>Erro ao salvar</span>
              </span>
            )}
          </span>
        </div>

        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:gap-2">
          {isAdministrator && <div className="flex items-center rounded-full border border-black/[0.06] bg-black/[0.035] p-0.5">
            <button
              type="button"
              onClick={() => {
                setEditorMode("simple");
                setIsFlowFullscreen(false);
              }}
              aria-pressed={editorMode === "simple"}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                editorMode === "simple"
                  ? "bg-[#1d1d1f] text-white shadow-[0_3px_8px_rgba(0,0,0,0.18)]"
                  : "text-[#6e6e73] hover:bg-white hover:text-[#2b2b30]"
              }`}
            >
              <PanelsTopLeft className="h-3.5 w-3.5" />
              Simples
            </button>
            <button
              type="button"
              onClick={() => setEditorMode("flow")}
              aria-pressed={editorMode === "flow"}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                editorMode === "flow"
                  ? "bg-[#1d1d1f] text-white shadow-[0_3px_8px_rgba(0,0,0,0.18)]"
                  : "text-[#6e6e73] hover:bg-white hover:text-[#2b2b30]"
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              Avançado
            </button>
          </div>}

          {editorMode === "flow" && (
            <button
              type="button"
              onClick={() => void enterFlowFullscreen()}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/70 px-4 text-xs font-medium text-[#1d1d1f] transition-colors hover:bg-white"
              title="Expandir o fluxo para tela cheia"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              Tela cheia
            </button>
          )}

          <button
            type="button"
            onClick={() => void openVisualEditor()}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-4 text-xs font-semibold text-sky-800 transition-colors hover:bg-sky-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <PanelsTopLeft className="h-3.5 w-3.5" />
            Arrastar e soltar
          </button>

          <div className="hidden items-center gap-1 border-r border-[#e5e5ea] pr-2 sm:flex">
            <button
              type="button"
              disabled={past.length === 0}
              onClick={undo}
              className="rounded-xl p-2 text-[#6e6e73] transition-colors hover:bg-[#f3f3f5] disabled:opacity-30 cursor-pointer"
              title="Desfazer"
            >
              <Undo2 className="h-4 w-4" />
          </button>
          <button
              type="button"
              disabled={future.length === 0}
              onClick={redo}
              className="rounded-xl p-2 text-[#6e6e73] transition-colors hover:bg-[#f3f3f5] disabled:opacity-30 cursor-pointer"
              title="Refazer"
            >
              <Redo2 className="h-4 w-4" />
          </button>
          </div>

          {canViewParticipants && (
            <Link
              href={`/quizzes/${initialQuiz.id}/participants`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/55 px-4 text-xs font-medium text-[#5b5b61] transition-colors hover:bg-white"
            >
              <Users className="h-3.5 w-3.5" />
              Participantes
            </Link>
          )}

          {canManageCollaborators && (
            <button
              type="button"
              onClick={() => setCollaboratorsOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/55 px-4 text-xs font-medium text-[#5b5b61] transition-colors hover:bg-white"
            >
              <Users className="h-3.5 w-3.5" />
              Equipe
            </button>
          )}

          <a
            href={`/q/${present.slug}?preview=1`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/55 px-4 text-xs font-medium text-[#5b5b61] transition-colors hover:bg-white"
          >
            <Eye className="h-3.5 w-3.5" />
            Visualizar
          </a>

          <Button size="sm" className="h-9" loading={publishing} onClick={handlePublish}>
            <Globe className="h-3.5 w-3.5" />
            {status === "published" ? "Atualizar publicação" : "Publicar"}
          </Button>
        </div>
      </div>

      {bannerMsg && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs font-medium ${
            bannerMsg.type === "success"
              ? "bg-emerald-50 text-emerald-800 border-b border-emerald-200"
              : "bg-rose-50 text-rose-800 border-b border-rose-200"
          }`}
        >
          <span>{bannerMsg.text}</span>
          <div className="flex items-center gap-3">
            {bannerMsg.type === "success" && (
              <a
                href={`/q/${present.slug}`}
                target="_blank"
                rel="noreferrer"
                className="underline font-semibold"
              >
                Abrir quiz publicado
              </a>
            )}
            <button
              type="button"
              onClick={() => setBannerMsg(null)}
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      )}
      </>
      )}

      {editorMode === "simple" ? (
        <div className="min-h-0 flex-1 grid grid-cols-1 grid-rows-[320px_minmax(500px,1fr)_minmax(420px,auto)] overflow-y-auto bg-[#f5f5f7] lg:grid-rows-1 lg:grid-cols-[270px_minmax(0,1fr)_330px] lg:overflow-hidden xl:grid-cols-[290px_minmax(0,1fr)_350px]">
          <div className="h-full min-h-0 overflow-hidden p-2">
            <QuestionSidebar
              questions={present.questions}
              breakdowns={present.settings.breakdowns}
              selection={selection}
              onSelect={setSelection}
              onAddQuestion={handleAddQuestion}
              onAddBreakdown={handleAddBreakdown}
              onDuplicateQuestion={handleDuplicateQuestion}
              onDuplicateBreakdown={handleDuplicateBreakdown}
              onDeleteQuestion={handleDeleteQuestion}
              onDeleteBreakdown={handleDeleteBreakdown}
              onReorderFlow={handleReorderFlow}
            />
          </div>

          <div className="h-full min-h-0 overflow-hidden">
            <EditorCanvas
              selection={selection}
              questions={present.questions}
              theme={present.theme}
              settings={present.settings}
              onUpdateWelcome={(patch) =>
                commitChange((c) => ({
                  ...c,
                  settings: {
                    ...c.settings,
                    welcome: { ...c.settings.welcome, ...patch },
                  },
                }))
              }
              onUpdateEnding={(patch) =>
                commitChange((c) => ({
                  ...c,
                  settings: {
                    ...c.settings,
                    ending: { ...c.settings.ending, ...patch },
                  },
                }))
              }
              onUpdateQuestion={(id, updater) =>
                commitChange((c) => ({
                  ...c,
                  questions: c.questions.map((q) => (q.id === id ? updater(q) : q)),
                }))
              }
              onUpdateBreakdown={(id, updater) =>
                commitChange((c) => ({
                  ...c,
                  settings: {
                    ...c.settings,
                    breakdowns: c.settings.breakdowns.map((screen) =>
                      screen.id === id ? updater(screen) : screen
                    ),
                  },
                }))
              }
            />
          </div>

          <div className="h-full min-h-0 overflow-hidden p-2">
            <PropertiesPanel
              quizId={initialQuiz.id}
              canUseTracking={canUseTracking}
              canManageDomain={canManageDomains}
              slug={present.slug}
              onSlugChange={(slug) => commitChange((c) => ({ ...c, slug }))}
              selection={selection}
              questions={present.questions}
              theme={present.theme}
              settings={present.settings}
              onChangeTheme={(theme) => commitChange((c) => ({ ...c, theme }))}
              onChangeSettings={(settings) =>
                commitChange((c) => ({ ...c, settings }))
              }
              onUpdateQuestion={(id, updater) =>
                commitChange((c) => ({
                  ...c,
                  questions: c.questions.map((q) => (q.id === id ? updater(q) : q)),
                }))
              }
            />
          </div>
        </div>
      ) : (
        <div
          className={`min-h-0 flex-1 grid grid-cols-1 overflow-y-auto bg-[#f5f5f7] lg:grid-rows-1 lg:overflow-hidden ${
            isToolsCollapsed
              ? isPropertiesCollapsed
                ? "grid-rows-[56px_minmax(500px,1fr)_56px]"
                : "grid-rows-[56px_minmax(500px,1fr)_minmax(420px,auto)]"
              : isPropertiesCollapsed
                ? "grid-rows-[320px_minmax(500px,1fr)_56px]"
                : "grid-rows-[320px_minmax(500px,1fr)_minmax(420px,auto)]"
          } ${
            isFlowFullscreen
              ? isToolsCollapsed
                ? isPropertiesCollapsed
                  ? "lg:grid-cols-[56px_minmax(0,1fr)_56px]"
                  : "lg:grid-cols-[56px_minmax(0,1fr)_310px]"
                : isPropertiesCollapsed
                  ? "lg:grid-cols-[235px_minmax(0,1fr)_56px]"
                  : "lg:grid-cols-[235px_minmax(0,1fr)_310px]"
              : isToolsCollapsed
                ? isPropertiesCollapsed
                  ? "lg:grid-cols-[56px_minmax(0,1fr)_56px]"
                  : "lg:grid-cols-[56px_minmax(0,1fr)_330px]"
                : isPropertiesCollapsed
                  ? "lg:grid-cols-[260px_minmax(0,1fr)_56px]"
                  : "lg:grid-cols-[260px_minmax(0,1fr)_330px]"
          }`}
        >
          <div className="h-full min-h-0 overflow-hidden p-2">
            <QuestionSidebar
              mode="flow"
              collapsed={isToolsCollapsed}
              onToggleCollapsed={() => setIsToolsCollapsed((collapsed) => !collapsed)}
              questions={present.questions}
              breakdowns={present.settings.breakdowns}
              selection={selection}
              onSelect={setSelection}
              onAddQuestion={handleAddQuestion}
              onAddBreakdown={handleAddBreakdown}
              onDuplicateQuestion={handleDuplicateQuestion}
              onDuplicateBreakdown={handleDuplicateBreakdown}
              onDeleteQuestion={handleDeleteQuestion}
              onDeleteBreakdown={handleDeleteBreakdown}
              onReorderFlow={handleReorderFlow}
            />
          </div>
          <div className="h-full min-h-0 overflow-hidden">
            <QuizFlowCanvas
              questions={present.questions}
              breakdowns={present.settings.breakdowns}
              selectedBreakdownId={
                selection.kind === "breakdown" ? selection.breakdownId : null
              }
              isDarkMode={isFlowDarkMode}
              onToggleDarkMode={() =>
                setIsFlowDarkMode((darkMode) => !darkMode)
              }
              selectedQuestionId={
                selection.kind === "question" ? selection.questionId : null
              }
              onSelectQuestion={(questionId) =>
                setSelection({ kind: "question", questionId })
              }
              onSelectBreakdown={(breakdownId) =>
                setSelection({ kind: "breakdown", breakdownId })
              }
              onSelectReport={() => setSelection({ kind: "report" })}
              onUpdateQuestion={(id, updater) =>
                commitChange((c) => ({
                  ...c,
                  questions: c.questions.map((q) => (q.id === id ? updater(q) : q)),
                }))
              }
              onUpdateBreakdown={(id, updater) =>
                commitChange((c) => ({
                  ...c,
                  settings: {
                    ...c.settings,
                    breakdowns: c.settings.breakdowns.map((screen) =>
                      screen.id === id ? updater(screen) : screen
                    ),
                  },
                }))
              }
            />
          </div>
          <div className="h-full min-h-0 overflow-hidden p-2">
            <PropertiesPanel
              quizId={initialQuiz.id}
              canUseTracking={canUseTracking}
              canManageDomain={canManageDomains}
              slug={present.slug}
              onSlugChange={(slug) => commitChange((c) => ({ ...c, slug }))}
              selection={selection}
              questions={present.questions}
              theme={present.theme}
              settings={present.settings}
              flowMode
              collapsed={isPropertiesCollapsed}
              onToggleCollapsed={() =>
                setIsPropertiesCollapsed((collapsed) => !collapsed)
              }
              onChangeTheme={(theme) => commitChange((c) => ({ ...c, theme }))}
              onChangeSettings={(settings) =>
                commitChange((c) => ({ ...c, settings }))
              }
              onUpdateQuestion={(id, updater) =>
                commitChange((c) => ({
                  ...c,
                  questions: c.questions.map((q) => (q.id === id ? updater(q) : q)),
                }))
              }
            />
          </div>
        </div>
      )}
      {collaboratorsOpen && (
        <CollaboratorsDialog
          quizId={initialQuiz.id}
          onClose={() => setCollaboratorsOpen(false)}
        />
      )}
    </div>
  );
}
