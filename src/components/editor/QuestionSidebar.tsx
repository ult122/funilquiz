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
  GripVertical,
  Plus,
  Copy,
  Trash2,
  Home,
  Flag,
  Settings,
  FileText,
} from "lucide-react";
import { QUESTION_TYPE_META, type QuestionType, type QuizQuestion } from "@/lib/quiz/types";

export type EditorSelection =
  | { kind: "welcome" }
  | { kind: "question"; questionId: string }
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
          ? "border-blue-600 bg-blue-50/70"
          : "border-slate-200 bg-white hover:border-slate-300"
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
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-slate-100 text-[11px] font-semibold text-slate-700 shrink-0">
            {index + 1}
          </span>
          <span className="text-[11px] font-medium text-blue-600 truncate">
            {meta.shortLabel}
          </span>
        </div>
        <p className="mt-1 text-xs font-medium text-slate-800 truncate">
          {question.title || "Pergunta sem título"}
        </p>
      </button>

      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDuplicate();
          }}
          className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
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

export function QuestionSidebar({
  questions,
  mode = "simple",
  selection,
  onSelect,
  onAddQuestion,
  onDuplicateQuestion,
  onDeleteQuestion,
  onReorderQuestions,
}: {
  questions: QuizQuestion[];
  mode?: "simple" | "flow";
  selection: EditorSelection;
  onSelect: (sel: EditorSelection) => void;
  onAddQuestion: (type: QuestionType) => void;
  onDuplicateQuestion: (id: string) => void;
  onDeleteQuestion: (id: string) => void;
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
      className={`flex h-full flex-col border-r ${
        mode === "flow"
          ? "border-slate-200/80 bg-white/80 backdrop-blur-md"
          : "border-slate-200 bg-white"
      }`}
    >
      <div
        className={`flex items-center justify-between border-b border-slate-100 px-4 py-3 ${
          mode === "flow" ? "bg-white/60" : ""
        }`}
      >
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          {mode === "flow" ? "Ferramentas do fluxo" : "Estrutura do Quiz"}
        </span>
        <button
          type="button"
          onClick={() => setPickerOpen((open) => !open)}
          title="Adicionar pergunta"
          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Pergunta
        </button>
      </div>

      {pickerOpen && (
        <div
          className={`border-b border-slate-200 p-3 max-h-80 overflow-y-auto ${
            mode === "flow" ? "bg-white/65" : "bg-slate-50"
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-700">
              Escolha o tipo de pergunta
            </span>
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              className="text-xs text-slate-500 hover:text-slate-700 cursor-pointer"
            >
              Fechar
            </button>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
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
                  className="flex flex-col items-start rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left hover:border-blue-400 hover:bg-blue-50/40 transition-colors cursor-pointer"
                >
                  <span className="text-xs font-semibold text-slate-800">
                    {meta.label}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {meta.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {mode === "flow" && (
          <p className="rounded-lg bg-blue-50 px-2.5 py-2 text-[11px] leading-4 text-blue-800">
            Perguntas normais seguem a sequência. Caixas flutuantes ficam soltas
            até serem conectadas à resposta desejada; edite-as no painel à direita.
          </p>
        )}

        {/* Tela Inicial */}
        <button
          type="button"
          onClick={() => onSelect({ kind: "welcome" })}
          className={`flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
            selection.kind === "welcome"
              ? "border-blue-600 bg-blue-50/70"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 shrink-0">
            <Home className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-800">Tela inicial</p>
            <p className="text-[11px] text-slate-500 truncate">
              Boas-vindas e LGPD
            </p>
          </div>
        </button>

        {/* Perguntas com Drag-and-Drop */}
        <div className="pt-1 pb-1">
          <p className="px-1 mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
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
                {questions.map((question, index) => (
                  <SortableQuestionItem
                    key={question.id}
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
              ? "border-blue-600 bg-blue-50/70"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-700 shrink-0">
            <Flag className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-800">
              Tela final & Redirecionamento
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              Agradecimento e link externo
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelect({ kind: "report" })}
          className={`flex w-full items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
            selection.kind === "report"
              ? "border-blue-600 bg-blue-50/70"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-50 text-violet-700 shrink-0">
            <FileText className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-800">
              Relatório personalizado
            </p>
            <p className="text-[11px] text-slate-500 truncate">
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
              ? "border-blue-600 bg-blue-50/70"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-100 text-slate-700 shrink-0">
            <Settings className="h-3.5 w-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-800">
              Comportamento & LGPD
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              Avanço automático, URL e abandono
            </p>
          </div>
        </button>
      </div>
    </aside>
  );
}
