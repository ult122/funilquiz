"use client";

import * as React from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Plus,
  Copy,
  Trash2,
  Home,
  Flag,
  Settings,
  FileText,
  Info,
} from "lucide-react";
import {
  QUESTION_TYPE_META,
  type QuestionType,
  type QuizBreakdownScreen,
  type QuizQuestion,
} from "@/lib/quiz/types";

export type EditorSelection =
  | { kind: "welcome" }
  | { kind: "question"; questionId: string }
  | { kind: "breakdown"; breakdownId: string }
  | { kind: "ending" }
  | { kind: "report" }
  | { kind: "settings" };

function SortableQuestionItem({
  question,
  index,
  selected,
  onSelect,
  onDuplicate,
  onDelete,
}: {
  question: QuizQuestion;
  index: number;
  selected: boolean;
  onSelect: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: question.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const meta = QUESTION_TYPE_META[question.type];

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group flex items-center gap-2 rounded-xl border p-2.5 text-left transition-all ${
        isDragging ? "opacity-60 shadow-md z-10" : ""
      } ${
        selected
          ? "border-[#c8c8ce] bg-[#f3f3f5] shadow-[0_1px_4px_rgba(0,0,0,0.07)]"
          : "border-[#e5e5ea] bg-white hover:border-[#c8c8ce]"
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-600 p-0.5 shrink-0"
        title="Arrastar para reordenar"
      >
        <GripVertical className="h-4 w-4" />
      </button>

      <button
        type="button"
        onClick={onSelect}
        className="flex-1 min-w-0 text-left cursor-pointer"
      >
        <div className="flex items-center gap-1.5">
          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[#f0f0f2] text-[11px] font-semibold text-[#5b5b61]">
            {index + 1}
          </span>
          <span className="truncate text-[11px] font-medium text-[#1d1d1f]">
            {meta.shortLabel}
          </span>
        </div>
        <p className="mt-1 text-xs font-medium text-slate-800 truncate">
          {question.title || "Pergunta sem título"}
        </p>
      </button>

      <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDuplicate();
          }}
          className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          title="Duplicar pergunta"
        >
          <Copy className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
          title="Excluir pergunta"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function BreakdownSidebarItem({
  screen,
  selected,
  onSelect,
  onDelete,
}: {
  screen: QuizBreakdownScreen;
  selected: boolean;
  onSelect: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      className={`ml-4 flex items-center gap-2 rounded-xl border p-2 text-left transition-all ${
        selected
          ? "border-[#b8c5c0] bg-[#f0f5f2] shadow-[0_1px_4px_rgba(0,0,0,0.06)]"
          : "border-dashed border-[#d6d9d7] bg-white/80 hover:border-[#a9cdbf]"
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#edf1f0] text-[#536b66]">
          <Info className="h-3.5 w-3.5" />
        </span>
        <span className="min-w-0">
          <span className="block text-xs font-semibold text-[#424248]">
            {screen.title || "Breaking down"}
          </span>
          <span className="block text-[10px] text-[#6e6e73]">
            Tela informativa
          </span>
        </span>
      </button>
      <button
        type="button"
        onClick={onDelete}
        aria-label="Excluir tela Breaking down"
        title="Excluir tela Breaking down"
        className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function QuestionSidebar({
  questions,
  breakdowns,
  mode = "simple",
  collapsed = false,
  onToggleCollapsed,
  selection,
  onSelect,
  onAddQuestion,
  onAddBreakdown,
  onDuplicateQuestion,
  onDeleteQuestion,
  onDeleteBreakdown,
  onReorderQuestions,
}: {
  questions: QuizQuestion[];
  breakdowns: QuizBreakdownScreen[];
  mode?: "simple" | "flow";
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  selection: EditorSelection;
  onSelect: (sel: EditorSelection) => void;
  onAddQuestion: (type: QuestionType) => void;
  onAddBreakdown: () => void;
  onDuplicateQuestion: (id: string) => void;
  onDeleteQuestion: (id: string) => void;
  onDeleteBreakdown: (id: string) => void;
  onReorderQuestions: (activeId: string, overId: string) => void;
}) {
  const [pickerOpen, setPickerOpen] = React.useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      onReorderQuestions(String(active.id), String(over.id));
    }
  }

  return (
    <aside
      className={`flex h-full flex-col ${
        mode === "flow"
          ? "flow-tools-sidebar flow-glass-panel rounded-[22px] border shadow-[1px_0_18px_rgba(20,20,25,0.08)]"
          : "border-r border-[#e5e5ea] bg-white/90"
      } ${
        collapsed && mode === "flow"
          ? "flex-row items-center justify-between px-3 lg:flex-col lg:justify-start lg:gap-3 lg:px-0 lg:py-3"
          : ""
      }`}
    >
      {collapsed && mode === "flow" ? (
        <>
          <span className="text-[10px] font-semibold text-[#5b5b61] lg:[writing-mode:vertical-rl] lg:rotate-180">
            Ferramentas
          </span>
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label="Expandir ferramentas do fluxo"
            title="Expandir ferramentas do fluxo"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/80 bg-white/65 text-[#5b5b61] transition-colors hover:bg-white"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </>
      ) : (
      <>
      <div
        className={`flow-tools-header flex items-center justify-between border-b border-[#e8e8ed] px-4 py-3 ${
          mode === "flow" ? "bg-white/18" : ""
        }`}
      >
        <div className="flow-tools-title-row flex min-w-0 items-center justify-between gap-1.5">
          <span
            className={`flow-tools-title font-semibold uppercase ${
              mode === "flow"
                ? "shrink-0 whitespace-nowrap text-[10px] tracking-[0.06em] text-[#424248]"
                : "text-[11px] tracking-[0.12em] text-[#75817b]"
            }`}
          >
            {mode === "flow" ? "Ferramentas do fluxo" : "Estrutura do Quiz"}
          </span>
          {mode === "flow" && (
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label="Minimizar ferramentas do fluxo"
              title="Minimizar ferramentas do fluxo"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6e6e73] transition-colors hover:bg-white hover:text-[#1d1d1f]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setPickerOpen((open) => !open)}
          aria-label="Adicionar pergunta"
          title="Adicionar pergunta"
          className={`inline-flex items-center gap-1.5 rounded-xl bg-[#1d1d1f] py-2 text-xs font-semibold text-white shadow-sm shadow-[#1d1d1f]/10 transition-colors hover:bg-[#000000] cursor-pointer ${
            mode === "flow" ? "px-2.5" : "px-3"
          }`}
        >
          <Plus className="h-3.5 w-3.5" />
          Pergunta
        </button>
      </div>

      {pickerOpen && (
        <div
          className={`max-h-80 overflow-y-auto border-b border-[#e5e5ea] p-3 ${
            mode === "flow" ? "bg-[#f7f7f9]" : "bg-[#f7f7f9]"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-[#424248]">
              Escolha o tipo de pergunta
            </span>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className="text-xs text-[#6e6e73] hover:text-[#2b2b30] cursor-pointer"
            >
              Fechar
            </button>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={() => {
                onAddBreakdown();
                setPickerOpen(false);
              }}
              className="flex flex-col items-start rounded-xl border border-[#d9d9df] bg-white px-3 py-2.5 text-left transition-all hover:border-[#a9cdbf] hover:bg-[#f5faf7] cursor-pointer"
            >
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[#424248]">
                <Info className="h-3.5 w-3.5" />
                Breaking down
              </span>
              <span className="text-[11px] leading-4 text-[#6e6e73]">
                Tela com texto e imagem entre perguntas
              </span>
            </button>
            {(Object.keys(QUESTION_TYPE_META) as QuestionType[]).map((type) => {
              const meta = QUESTION_TYPE_META[type];
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    onAddQuestion(type);
                    setPickerOpen(false);
                  }}
                  className="flex flex-col items-start rounded-xl border border-[#e5e5ea] bg-white px-3 py-2.5 text-left transition-all hover:border-[#a9cdbf] hover:bg-[#f5faf7] cursor-pointer"
                >
                  <span className="text-xs font-semibold text-[#424248]">
                    {meta.label}
                  </span>
                  <span className="text-[11px] leading-4 text-[#6e6e73]">
                    {meta.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {/* Tela Inicial */}
        <button
          type="button"
          onClick={() => onSelect({ kind: "welcome" })}
          className={`flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
            selection.kind === "welcome"
              ? "border-[#c8c8ce] bg-[#f3f3f5] shadow-[0_1px_4px_rgba(0,0,0,0.07)]"
              : "border-[#e5e5ea] bg-white hover:border-[#c8c8ce]"
          }`}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#f0f0f2] text-[#1d1d1f]">
            <Home className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#424248]">Tela inicial</p>
            <p className="truncate text-[11px] text-[#6e6e73]">
              Boas-vindas e LGPD
            </p>
          </div>
        </button>

        {/* Perguntas com Drag-and-Drop */}
        <div className="pt-1 pb-1">
          <p
            className={`mb-1.5 px-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${
              mode === "flow" ? "text-[#5b5b61]" : "text-[#89938e]"
            }`}
          >
            Perguntas ({questions.length})
          </p>
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={questions.map((q) => q.id)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2">
                {breakdowns
                  .filter((screen) => screen.afterQuestionId === null)
                  .map((screen) => (
                    <BreakdownSidebarItem
                      key={screen.id}
                      screen={screen}
                      selected={
                        selection.kind === "breakdown" &&
                        selection.breakdownId === screen.id
                      }
                      onSelect={() =>
                        onSelect({ kind: "breakdown", breakdownId: screen.id })
                      }
                      onDelete={() => onDeleteBreakdown(screen.id)}
                    />
                  ))}
                {questions.map((question, index) => (
                  <React.Fragment key={question.id}>
                    <SortableQuestionItem
                      question={question}
                      index={index}
                      selected={
                        selection.kind === "question" &&
                        selection.questionId === question.id
                      }
                      onSelect={() =>
                        onSelect({ kind: "question", questionId: question.id })
                      }
                      onDuplicate={() => onDuplicateQuestion(question.id)}
                      onDelete={() => onDeleteQuestion(question.id)}
                    />
                    {breakdowns
                      .filter((screen) => screen.afterQuestionId === question.id)
                      .map((screen) => (
                        <BreakdownSidebarItem
                          key={screen.id}
                          screen={screen}
                          selected={
                            selection.kind === "breakdown" &&
                            selection.breakdownId === screen.id
                          }
                          onSelect={() =>
                            onSelect({
                              kind: "breakdown",
                              breakdownId: screen.id,
                            })
                          }
                          onDelete={() => onDeleteBreakdown(screen.id)}
                        />
                      ))}
                  </React.Fragment>
                ))}
                {breakdowns
                  .filter(
                    (screen) =>
                      screen.afterQuestionId !== null &&
                      !questions.some((question) => question.id === screen.afterQuestionId)
                  )
                  .map((screen) => (
                    <BreakdownSidebarItem
                      key={screen.id}
                      screen={screen}
                      selected={
                        selection.kind === "breakdown" &&
                        selection.breakdownId === screen.id
                      }
                      onSelect={() =>
                        onSelect({ kind: "breakdown", breakdownId: screen.id })
                      }
                      onDelete={() => onDeleteBreakdown(screen.id)}
                    />
                  ))}
              </div>
            </SortableContext>
          </DndContext>
        </div>

        {/* Tela Final */}
        <button
          type="button"
          onClick={() => onSelect({ kind: "ending" })}
          className={`flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
            selection.kind === "ending"
              ? "border-[#c8c8ce] bg-[#f3f3f5] shadow-[0_1px_4px_rgba(0,0,0,0.07)]"
              : "border-[#e5e5ea] bg-white hover:border-[#c8c8ce]"
          }`}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-800">
            <Flag className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#424248]">
              Tela final & Redirecionamento
            </p>
            <p className="truncate text-[11px] text-[#6e6e73]">
              Agradecimento e link externo
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelect({ kind: "report" })}
          className={`flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
            selection.kind === "report"
              ? "border-[#c8c8ce] bg-[#f3f3f5] shadow-[0_1px_4px_rgba(0,0,0,0.07)]"
              : "border-[#e5e5ea] bg-white hover:border-[#c8c8ce]"
          }`}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#edf1f0] text-[#536b66]">
            <FileText className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#424248]">
              Relatório personalizado
            </p>
            <p className="truncate text-[11px] text-[#6e6e73]">
              Categorias por pontuação
            </p>
          </div>
        </button>

        {/* Configurações gerais */}
        <button
          type="button"
          onClick={() => onSelect({ kind: "settings" })}
          className={`flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
            selection.kind === "settings"
              ? "border-[#c8c8ce] bg-[#f3f3f5] shadow-[0_1px_4px_rgba(0,0,0,0.07)]"
              : "border-[#e5e5ea] bg-white hover:border-[#c8c8ce]"
          }`}
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#f0f0f2] text-[#5b5b61]">
            <Settings className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#424248]">
              Comportamento & LGPD
            </p>
            <p className="truncate text-[11px] text-[#6e6e73]">
              Avanço automático, URL e abandono
            </p>
          </div>
        </button>
      </div>
      </>
      )}
    </aside>
  );
}
