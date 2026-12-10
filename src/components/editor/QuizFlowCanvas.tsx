"use client";

import * as React from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  type MiniMapNodeProps,
  Position,
  ReactFlow,
  useReactFlow,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
  type NodeTypes,
} from "@xyflow/react";
import { FileText, GitBranch, Info, Moon, Sun } from "lucide-react";
import type { QuizBreakdownScreen, QuizQuestion } from "@/lib/quiz/types";
import { getNextQuestionId, wouldCreateFlowCycle } from "@/lib/quiz/flow";

interface FlowNodeData extends Record<string, unknown> {
  kind: "question" | "report" | "breakdown";
  questionId: string | null;
  breakdownId: string | null;
  afterQuestionId: string | null;
  sequenceLabel: string;
  title: string;
  questionNumber: number;
  selected: boolean;
  multipleChoice: boolean;
  detached: boolean;
  defaultRouteLabel: string;
  options: Array<{
    id: string;
    label: string;
    nextQuestionId: string | null;
    routeTargets: Array<{ id: string; label: string }>;
  }>;
  pendingOptionId: string | null;
  onChooseOption: (questionId: string, optionId: string) => void;
  onSelectBreakdown: (breakdownId: string) => void;
  onSetOptionRoute: (
    questionId: string,
    optionId: string,
    targetQuestionId: string | null
  ) => boolean;
}

type FlowNode = Node<FlowNodeData>;
type PendingSource = { questionId: string; optionId: string };

const flowNodeTypes: NodeTypes = {
  quizFlowNode: FlowNodeRenderer,
};

function QuizMiniMapNode({
  id,
  x,
  y,
  width,
  height,
  borderRadius,
  color,
  strokeColor,
  strokeWidth,
  shapeRendering,
  selected,
}: MiniMapNodeProps) {
  const inset = Math.min(1.5, width / 5, height / 5);
  const detailWidth = Math.max(0, width - inset * 4);

  return (
    <g shapeRendering={shapeRendering}>
      <rect
        x={x + inset}
        y={y + inset}
        width={Math.max(0, width - inset * 2)}
        height={Math.max(0, height - inset * 2)}
        rx={Math.max(1, borderRadius)}
        fill={color}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        opacity={selected ? 1 : 0.88}
      />
      {width > 14 && height > 18 && (
        <>
          <rect
            x={x + inset * 2}
            y={y + inset * 2}
            width={detailWidth}
            height={Math.max(1, Math.min(2, height * 0.06))}
            rx={1}
            fill="rgba(255,255,255,0.9)"
          />
          <path
            d={`M ${x + inset * 2} ${y + height * 0.36} h ${detailWidth} M ${
              x + inset * 2
            } ${y + height * 0.47} h ${detailWidth}`}
            fill="none"
            stroke="rgba(255,255,255,0.7)"
            strokeLinecap="round"
            strokeWidth={Math.max(1, height * 0.025)}
          />
        </>
      )}
      <title>
        {id === "quiz-report-result"
          ? "Relatório final"
          : id.startsWith("quiz-breakdown-")
            ? "Breaking down"
            : "Pergunta"}
      </title>
    </g>
  );
}

function FlowNodeRenderer({ data }: NodeProps<FlowNode>) {
  if (data.kind === "breakdown") {
    return (
      <div
        className={`relative w-56 cursor-grab rounded-2xl border-2 bg-[#f0f7f3] px-4 py-4 shadow-[0_8px_24px_rgba(20,20,25,0.08)] active:cursor-grabbing ${
          data.selected
            ? "border-[#5c8b70] ring-2 ring-[#5c8b70]/15"
            : "border-[#b8d0c0]"
        }`}
      >
        <Handle
          type="target"
          position={Position.Left}
          id="target"
          isConnectable={false}
          className="!pointer-events-auto !h-7 !w-7 !border-2 !border-white !bg-[#6b9b7d]"
        />
        <div className="flex items-center gap-2 text-[#41614c]">
          <Info className="h-4 w-4 shrink-0" />
          <span className="text-[9px] font-semibold uppercase tracking-[0.08em]">
            Breaking down
          </span>
        </div>
        <p className="mt-2 line-clamp-2 text-xs font-semibold text-slate-800">
          {data.title || "Tela informativa"}
        </p>
        <p className="mt-1 text-[10px] leading-4 text-slate-600">
          {data.sequenceLabel}
        </p>
        <Handle
          type="source"
          position={Position.Right}
          id="source"
          isConnectable={false}
          className="!pointer-events-auto !h-7 !w-7 !border-2 !border-white !bg-[#6b9b7d]"
        />
      </div>
    );
  }

  if (data.kind === "report") {
    return (
      <div className="relative min-w-48 rounded-2xl border-2 border-violet-200 bg-violet-50/80 px-4 py-4 shadow-[0_8px_24px_rgba(20,20,25,0.07)]">
        <Handle
          type="target"
          position={Position.Left}
          id="target"
          isConnectable={false}
          className="!pointer-events-auto !h-8 !w-8 !border-2 !border-white !bg-violet-500 !cursor-grab"
        />
        <div className="flex items-center gap-2 text-violet-800">
          <FileText className="h-4 w-4" />
          <span className="text-sm font-semibold">Relatório final</span>
        </div>
        <p className="mt-1 text-[11px] leading-4 text-violet-700">
          Calculado com as respostas e pontos
        </p>
      </div>
    );
  }

  return (
    <div
      className={`relative w-64 rounded-[18px] border bg-white shadow-[0_8px_24px_rgba(20,20,25,0.07)] ${
        data.selected ? "border-[#5f5f64] ring-2 ring-[#1d1d1f]/10" : "border-[#e5e5ea]"
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        id="target"
        title="Destino da ligação"
        className="!pointer-events-auto !h-8 !w-8 !border-2 !border-white !bg-[#1d1d1f] !cursor-grab"
      />
      <div className="border-b border-[#e8e8ed] px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#f0f0f2] text-[11px] font-bold text-[#1d1d1f]">
            {data.questionNumber}
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-400">
            Pergunta
          </span>
          {data.multipleChoice && (
            <span className="ml-auto rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-medium text-amber-700">
              Múltipla seleção
            </span>
          )}
          {data.detached && (
            <span className="ml-auto rounded-full bg-violet-50 px-2 py-0.5 text-[9px] font-medium text-violet-700">
              Flutuante
            </span>
          )}
        </div>
        <p className="mt-2 line-clamp-2 text-xs font-semibold text-slate-800">
          {data.title || "Pergunta sem título"}
        </p>
      </div>
      <div className="space-y-1.5 p-2.5">
        {data.options.length > 0 ? (
          data.options.map((option) => (
            <div
              key={option.id}
              role={!data.multipleChoice ? "button" : undefined}
              tabIndex={!data.multipleChoice ? 0 : undefined}
              aria-pressed={
                !data.multipleChoice &&
                data.pendingOptionId === option.id
              }
              onClick={(event) => {
                event.stopPropagation();
                if (
                  data.multipleChoice ||
                  (event.target instanceof Element &&
                    event.target.closest(".react-flow__handle"))
                ) {
                  return;
                }
                if (data.questionId) {
                  data.onChooseOption(data.questionId, option.id);
                }
              }}
              onKeyDown={(event) => {
                if (
                  !data.multipleChoice &&
                  (event.key === "Enter" || event.key === " ")
                ) {
                  event.preventDefault();
                  event.stopPropagation();
                  if (data.questionId) {
                    data.onChooseOption(data.questionId, option.id);
                  }
                }
              }}
              title={
                data.multipleChoice
                  ? undefined
                  : "Clique e depois escolha o destino, ou arraste o ponto azul"
              }
              className={`nodrag relative cursor-pointer rounded-lg border py-2 pl-2.5 pr-6 text-[10px] transition-colors ${
                data.pendingOptionId === option.id
                  ? "border-[#babac0] bg-[#f3f3f5] text-[#45454b] ring-1 ring-[#e5e5ea]"
                  : "border-[#e8e8ed] bg-[#f7f7f9] text-slate-600 hover:border-[#e5e5ea] hover:bg-[#f5f5f7]"
              }`}
            >
              <span className="block truncate pr-1">
                {option.label || "Alternativa"}
              </span>
              {!data.multipleChoice && (
                <>
                  <select
                    value={option.nextQuestionId ?? ""}
                    aria-label={`Próximo destino da resposta: ${option.label || "Alternativa"}`}
                    onClick={(event) => event.stopPropagation()}
                    onKeyDown={(event) => event.stopPropagation()}
                    onChange={(event) => {
                      if (data.questionId) {
                        data.onSetOptionRoute(
                          data.questionId,
                          option.id,
                          event.currentTarget.value || null
                        );
                      }
                    }}
                    className="nodrag nowheel mt-1.5 block w-full rounded-lg border border-[#e5e5ea] bg-white py-1 pl-1.5 pr-6 text-[9px] text-slate-600 outline-none focus:border-[#a4a4aa]"
                  >
                    <option value="">{data.defaultRouteLabel}</option>
                    {option.routeTargets.map((target) => (
                      <option key={target.id} value={target.id}>
                        {target.label}
                      </option>
                    ))}
                  </select>
                  <Handle
                    type="source"
                    position={Position.Right}
                    id={option.id}
                    isConnectable
                    title="Arraste esta resposta até a pergunta de destino"
                    className={`!pointer-events-auto !h-8 !w-8 !border-2 !border-white !cursor-grab ${
                      data.pendingOptionId === option.id
                        ? "!bg-[#000000]"
                        : "!bg-[#1d1d1f]"
                    }`}
                  />
                </>
              )}
            </div>
          ))
        ) : (
          <p className="text-[10px] text-slate-400">Resposta aberta</p>
        )}
      </div>
      {(data.multipleChoice || !data.options.length) && (
        <Handle
          type="source"
          position={Position.Right}
          id="default"
          isConnectable={false}
          className="!pointer-events-none"
        />
      )}
    </div>
  );
}

function createNodes(
  questions: QuizQuestion[],
  breakdowns: QuizBreakdownScreen[],
  selectedQuestionId: string | null,
  selectedBreakdownId: string | null,
  pendingSource: PendingSource | null,
  onChooseOption: (questionId: string, optionId: string) => void,
  onSelectBreakdown: (breakdownId: string) => void,
  onSetOptionRoute: (
    questionId: string,
    optionId: string,
    targetQuestionId: string | null
  ) => boolean
): FlowNode[] {
  const questionNodes = questions.map((question, index): FlowNode => ({
    id: question.id,
    type: "quizFlowNode",
    position: question.appearance_config.flowPosition ?? {
      x: 70 + (index % 3) * 340,
      y: 70 + Math.floor(index / 3) * 290,
    },
    data: {
      kind: "question",
      questionId: question.id,
      breakdownId: null,
      afterQuestionId: null,
      sequenceLabel: "",
      title: question.title,
      questionNumber: index + 1,
      selected: selectedQuestionId === question.id,
      multipleChoice: question.type === "multiple_choice",
      detached: question.appearance_config.flowDetached ?? false,
      defaultRouteLabel: getNextQuestionId(questions, question.id)
        ? "Seguir ordem padrão"
        : "Finalizar no relatório",
      pendingOptionId:
        pendingSource?.questionId === question.id
          ? pendingSource.optionId
          : null,
      onChooseOption,
      onSelectBreakdown,
      onSetOptionRoute,
      options: question.options.map((option) => ({
        id: option.id,
        label: option.label,
        nextQuestionId: option.next_question_id,
        routeTargets: questions
          .filter(
            (target) =>
              target.id !== question.id &&
              !wouldCreateFlowCycle(questions, question.id, target.id)
          )
          .map((target) => ({
            id: target.id,
            label: target.title || "Pergunta sem título",
          })),
      })),
    },
  }));
  const maxQuestionY = questionNodes.reduce(
    (max, node) => Math.max(max, node.position.y),
    70
  );
  const breakdownNodes = breakdowns.map((screen, index): FlowNode => {
    const anchorIndex = screen.afterQuestionId
      ? questions.findIndex((question) => question.id === screen.afterQuestionId)
      : -1;
    const sequenceLabel =
      screen.afterQuestionId === null
        ? "Antes da primeira pergunta"
        : anchorIndex >= 0
          ? `Após pergunta ${anchorIndex + 1}`
          : "Pergunta relacionada não encontrada";

    return {
      id: `quiz-breakdown-${screen.id}`,
      type: "quizFlowNode",
      position: screen.flowPosition ?? {
        x: 70 + (index % 3) * 260,
        y: questions.length > 0
          ? maxQuestionY + 340 + Math.floor(index / 3) * 180
          : 70 + Math.floor(index / 3) * 180,
      },
      data: {
        kind: "breakdown",
        questionId: null,
        breakdownId: screen.id,
        afterQuestionId: screen.afterQuestionId,
        sequenceLabel,
        title: screen.title,
        questionNumber: 0,
        selected: selectedBreakdownId === screen.id,
        multipleChoice: false,
        detached: false,
        defaultRouteLabel: "",
        options: [],
        pendingOptionId: null,
        onChooseOption,
        onSelectBreakdown,
        onSetOptionRoute,
      },
    };
  });
  const lastQuestionPosition = questionNodes[questionNodes.length - 1]?.position;
  const reportNode: FlowNode = {
    id: "quiz-report-result",
    type: "quizFlowNode",
    position: {
      x: (lastQuestionPosition?.x ?? 70) + 360,
      y: lastQuestionPosition?.y ?? 70,
    },
    data: {
      kind: "report",
      questionId: null,
      breakdownId: null,
      afterQuestionId: null,
      sequenceLabel: "",
      title: "Relatório final",
      questionNumber: 0,
      selected: false,
      multipleChoice: false,
      detached: false,
      defaultRouteLabel: "",
      pendingOptionId: null,
      onChooseOption,
      onSelectBreakdown,
      onSetOptionRoute,
      options: [],
    },
  };
  return [...questionNodes, ...breakdownNodes, reportNode];
}

function getBreakdownNodeId(breakdownId: string): string {
  return `quiz-breakdown-${breakdownId}`;
}

function createEdges(
  questions: QuizQuestion[],
  breakdowns: QuizBreakdownScreen[]
): Edge[] {
  const reportNodeId = "quiz-report-result";
  const incomingQuestionIds = new Set(
    questions.flatMap((question) =>
      question.options
        .map((option) => option.next_question_id)
        .filter((targetId): targetId is string => Boolean(targetId))
    )
  );
  const edges: Edge[] = [];
  questions.forEach((question) => {
    const defaultTargetId =
      getNextQuestionId(questions, question.id) ?? reportNodeId;
    const screens = breakdowns.filter(
      (screen) => screen.afterQuestionId === question.id
    );
    const firstTargetId = screens[0]
      ? getBreakdownNodeId(screens[0].id)
      : defaultTargetId;
    const floatingAndUnlinked =
      question.appearance_config.flowDetached &&
      !incomingQuestionIds.has(question.id);
    if (question.options.length === 0 || question.type === "multiple_choice") {
      if (!floatingAndUnlinked) {
        edges.push({
          id: `${question.id}-default`,
          source: question.id,
          sourceHandle: "default",
          target: firstTargetId,
          targetHandle: "target",
          type: "smoothstep",
          markerEnd: { type: MarkerType.ArrowClosed },
          style: { stroke: "#94a3b8", strokeDasharray: "5 4" },
        });
      }
    } else {
      question.options.forEach((option) => {
        const explicit = Boolean(option.next_question_id);
        if (floatingAndUnlinked && !explicit) return;
        const routeTargetId = option.next_question_id ?? defaultTargetId;
        edges.push({
          id: `${question.id}-${option.id}`,
          source: question.id,
          sourceHandle: option.id,
          target: screens.length > 0 ? firstTargetId : routeTargetId,
          targetHandle: "target",
          label: option.label,
          type: "smoothstep",
          markerEnd: { type: MarkerType.ArrowClosed },
          style: { stroke: explicit ? "#1d1d1f" : "#a5b1aa" },
          labelStyle: { fill: explicit ? "#1d4ed8" : "#64748b", fontSize: 10 },
          labelBgStyle: { fill: "#fff", fillOpacity: 0.9 },
        });
      });
    }

    if (screens.length === 0) return;
    screens.forEach((screen, index) => {
      const nextScreen = screens[index + 1];
      const routeTargets = question.options.length === 0 ||
        question.type === "multiple_choice"
        ? floatingAndUnlinked
          ? []
          : [defaultTargetId]
        : question.options
            .filter(
              (option) => !floatingAndUnlinked || option.next_question_id
            )
            .map((option) => option.next_question_id ?? defaultTargetId)
            .filter((targetId, targetIndex, targets) =>
              targets.indexOf(targetId) === targetIndex
            );
      const targets = nextScreen
        ? [getBreakdownNodeId(nextScreen.id)]
        : routeTargets;

      targets.forEach((targetId) => {
        edges.push({
          id: `${getBreakdownNodeId(screen.id)}-${targetId}`,
          source: getBreakdownNodeId(screen.id),
          sourceHandle: "source",
          target: targetId,
          targetHandle: "target",
          type: "smoothstep",
          markerEnd: { type: MarkerType.ArrowClosed },
          style: { stroke: "#6b9b7d", strokeDasharray: "5 4" },
        });
      });
    });
  });

  const initialScreens = breakdowns.filter(
    (screen) => screen.afterQuestionId === null
  );
  const firstQuestionId =
    questions.find((question) => !question.appearance_config.flowDetached)?.id ??
    null;
  initialScreens.forEach((screen, index) => {
    const nextTargetId = initialScreens[index + 1]
      ? getBreakdownNodeId(initialScreens[index + 1].id)
      : firstQuestionId;
    if (!nextTargetId) return;
    edges.push({
      id: `${getBreakdownNodeId(screen.id)}-${nextTargetId}`,
      source: getBreakdownNodeId(screen.id),
      sourceHandle: "source",
      target: nextTargetId,
      targetHandle: "target",
      type: "smoothstep",
      markerEnd: { type: MarkerType.ArrowClosed },
      style: { stroke: "#6b9b7d", strokeDasharray: "5 4" },
    });
  });

  return edges;
}

function BreakdownViewportFocus({
  selectedBreakdownId,
  breakdowns,
  questions,
}: {
  selectedBreakdownId: string | null;
  breakdowns: QuizBreakdownScreen[];
  questions: QuizQuestion[];
}) {
  const { fitView } = useReactFlow<FlowNode, Edge>();
  const lastFocusedRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (!selectedBreakdownId) {
      lastFocusedRef.current = null;
      return;
    }

    const screen = breakdowns.find(
      (item) => item.id === selectedBreakdownId
    );
    if (!screen) return;

    const focusKey = `${screen.id}:${screen.afterQuestionId ?? "start"}`;
    if (lastFocusedRef.current === focusKey) return;
    lastFocusedRef.current = focusKey;

    const nodeIds = new Set<string>([getBreakdownNodeId(screen.id)]);
    const relatedScreens = breakdowns.filter(
      (item) => item.afterQuestionId === screen.afterQuestionId
    );
    relatedScreens.forEach((item) => nodeIds.add(getBreakdownNodeId(item.id)));

    if (screen.afterQuestionId) {
      const question = questions.find(
        (item) => item.id === screen.afterQuestionId
      );
      if (question) {
        nodeIds.add(question.id);
        const defaultTargetId =
          getNextQuestionId(questions, question.id) ?? "quiz-report-result";
        const targetIds =
          question.options.length === 0 ||
          question.type === "multiple_choice"
            ? [defaultTargetId]
            : question.options.map(
                (option) => option.next_question_id ?? defaultTargetId
              );
        targetIds.forEach((id) => nodeIds.add(id));
      }
    } else {
      const firstQuestionId =
        questions.find(
          (question) => !question.appearance_config.flowDetached
        )?.id;
      if (firstQuestionId) nodeIds.add(firstQuestionId);
    }

    const frame = requestAnimationFrame(() => {
      void fitView({
        nodes: Array.from(nodeIds, (id) => ({ id })),
        padding: 0.3,
        duration: 300,
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [breakdowns, fitView, questions, selectedBreakdownId]);

  return null;
}

export function QuizFlowCanvas({
  questions,
  breakdowns,
  selectedQuestionId,
  selectedBreakdownId,
  isDarkMode,
  onToggleDarkMode,
  onSelectQuestion,
  onSelectBreakdown,
  onSelectReport,
  onUpdateQuestion,
  onUpdateBreakdown,
}: {
  questions: QuizQuestion[];
  breakdowns: QuizBreakdownScreen[];
  selectedQuestionId: string | null;
  selectedBreakdownId: string | null;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onSelectQuestion: (questionId: string) => void;
  onSelectBreakdown: (breakdownId: string) => void;
  onSelectReport: () => void;
  onUpdateQuestion: (
    questionId: string,
    updater: (question: QuizQuestion) => QuizQuestion
  ) => void;
  onUpdateBreakdown: (
    breakdownId: string,
    updater: (screen: QuizBreakdownScreen) => QuizBreakdownScreen
  ) => void;
}) {
  const [flowError, setFlowError] = React.useState<string | null>(null);
  const [pendingSource, setPendingSource] =
    React.useState<PendingSource | null>(null);
  const onChooseOption = React.useCallback(
    (questionId: string, optionId: string) => {
      setFlowError(null);
      setPendingSource((current) =>
        current?.questionId === questionId && current.optionId === optionId
          ? null
          : { questionId, optionId }
      );
    },
    []
  );
  const setOptionRoute = React.useCallback(
    (
      questionId: string,
      optionId: string,
      targetQuestionId: string | null
    ): boolean => {
      setFlowError(null);
      const sourceQuestion = questions.find(
        (question) => question.id === questionId
      );
      const sourceOption = sourceQuestion?.options.find(
        (option) => option.id === optionId
      );
      const targetQuestion = targetQuestionId
        ? questions.find((question) => question.id === targetQuestionId)
        : null;

      if (!sourceQuestion || sourceQuestion.type === "multiple_choice") {
        setFlowError(
          "Use uma alternativa de pergunta de escolha única para criar a ligação."
        );
        return false;
      }
      if (!sourceOption || (targetQuestionId && !targetQuestion)) {
        setFlowError(
          "As ligações precisam sair de uma alternativa e chegar a uma pergunta."
        );
        return false;
      }
      if (
        targetQuestionId &&
        wouldCreateFlowCycle(questions, questionId, targetQuestionId)
      ) {
        setFlowError("Essa ligação criaria um ciclo no fluxo.");
        return false;
      }

      onUpdateQuestion(questionId, (question) => ({
        ...question,
        options: question.options.map((option) =>
          option.id === optionId
            ? { ...option, next_question_id: targetQuestionId }
            : option
        ),
      }));
      return true;
    },
    [onUpdateQuestion, questions]
  );
  const initialNodes = React.useMemo(
    () =>
      createNodes(
        questions,
        breakdowns,
        selectedQuestionId,
        selectedBreakdownId,
        pendingSource,
        onChooseOption,
        onSelectBreakdown,
        setOptionRoute
      ),
    [
      onChooseOption,
      onSelectBreakdown,
      breakdowns,
      pendingSource,
      questions,
      selectedBreakdownId,
      selectedQuestionId,
      setOptionRoute,
    ]
  );
  const [nodes, setNodes, onNodesChange] =
    useNodesState<FlowNode>(initialNodes);
  const edges = React.useMemo(
    () => createEdges(questions, breakdowns),
    [breakdowns, questions]
  );

  React.useEffect(() => {
    setNodes(initialNodes);
  }, [initialNodes, setNodes]);

  const connectOptionToQuestion = React.useCallback(
    (sourceId: string | null, optionId: string | null, targetId: string) => {
      const targetQuestion = questions.find(
        (question) => question.id === targetId
      );

      if (!sourceId || !optionId) {
        setFlowError(
          "As ligações precisam sair de uma alternativa e chegar a uma pergunta."
        );
        return;
      }
      if (!targetQuestion) {
        setFlowError("As ligações precisam sair de uma alternativa e chegar a uma pergunta.");
        return;
      }
      if (!setOptionRoute(sourceId, optionId, targetQuestion.id)) return;
      setPendingSource(null);
      onSelectQuestion(targetQuestion.id);
    },
    [onSelectQuestion, questions, setOptionRoute]
  );

  const onConnect = React.useCallback(
    (connection: Connection) =>
      connectOptionToQuestion(
        connection.source,
        connection.sourceHandle,
        connection.target
      ),
    [connectOptionToQuestion]
  );

  const onNodeDragStop = React.useCallback(
    (_event: MouseEvent | TouchEvent, node: FlowNode) => {
      if (node.data.kind === "question" && node.data.questionId) {
        onUpdateQuestion(node.data.questionId, (question) => ({
          ...question,
          appearance_config: {
            ...question.appearance_config,
            flowPosition: node.position,
          },
        }));
      } else if (node.data.kind === "breakdown" && node.data.breakdownId) {
        onUpdateBreakdown(node.data.breakdownId, (screen) => ({
          ...screen,
          flowPosition: node.position,
        }));
      }
    },
    [onUpdateBreakdown, onUpdateQuestion]
  );

  return (
    <section
      className={`flow-canvas flex h-full min-h-0 flex-col ${
        isDarkMode ? "flow-canvas-dark" : "bg-[#f5f5f7]"
      }`}
    >
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 ${
          isDarkMode
            ? "border-white/10 bg-[#181b22] text-white"
            : "border-[#e5e5ea] bg-white"
        }`}
      >
        <div>
          <h2
            className={`flex items-center gap-2 text-sm font-semibold ${
              isDarkMode ? "text-slate-100" : "text-[#424248]"
            }`}
          >
            <GitBranch className={`h-4 w-4 ${isDarkMode ? "text-slate-300" : "text-[#1d1d1f]"}`} />
            Fluxo de perguntas
          </h2>
          <p className={`mt-0.5 text-[11px] ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
            Arraste os blocos para reposicioná-los. Para ramificar, arraste o
            ponto de uma resposta até uma pergunta, ou clique nos dois.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {pendingSource ? (
            <div className="flex items-center gap-2 text-[10px]">
              <span className={`font-medium ${isDarkMode ? "text-slate-200" : "text-[#1d1d1f]"}`}>
                Resposta selecionada para ligar
              </span>
              <button
                type="button"
                onClick={() => setPendingSource(null)}
                className={`rounded-lg border px-2 py-1 transition-colors ${
                  isDarkMode
                    ? "border-white/15 text-slate-300 hover:bg-white/10"
                    : "border-[#e5e5ea] text-slate-600 hover:bg-[#f5f5f7]"
                }`}
              >
                Cancelar
              </button>
            </div>
          ) : (
            <span className={`text-[10px] ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>
              Ligações destacadas são ramificações personalizadas
            </span>
          )}
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-pressed={isDarkMode}
            title={isDarkMode ? "Usar fundo claro" : "Usar fundo noturno"}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-medium transition-colors ${
              isDarkMode
                ? "border-white/15 bg-white/10 text-slate-100 hover:bg-white/15"
                : "border-[#e5e5ea] bg-white/80 text-[#5b5b61] hover:bg-white"
            }`}
          >
            {isDarkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            {isDarkMode ? "Fundo claro" : "Fundo noturno"}
          </button>
        </div>
      </div>
      {flowError && (
        <p
          role="alert"
          className={`border-b px-4 py-2 text-xs ${
            isDarkMode
              ? "border-rose-300/20 bg-rose-950/70 text-rose-200"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {flowError}
        </p>
      )}
      {questions.length === 0 && breakdowns.length === 0 ? (
        <div className="flex flex-1 items-center justify-center p-8 text-center text-sm text-slate-500">
          Adicione uma pergunta para começar a montar o fluxo.
        </div>
      ) : (
        <div className="min-h-0 flex-1">
          <ReactFlow<FlowNode>
            nodes={nodes}
            edges={edges}
            nodeTypes={flowNodeTypes}
            onNodesChange={onNodesChange}
            onConnect={onConnect}
            onNodeClick={(_event, node) => {
              if (pendingSource) {
                if (node.data.kind === "question" && node.data.questionId) {
                  connectOptionToQuestion(
                    pendingSource.questionId,
                    pendingSource.optionId,
                    node.data.questionId
                  );
                } else {
                  setFlowError("Escolha uma pergunta como destino da ligação.");
                }
                return;
              }
              if (node.data.kind === "report") onSelectReport();
              else if (node.data.kind === "breakdown" && node.data.breakdownId) {
                onSelectBreakdown(node.data.breakdownId);
              } else if (node.data.questionId) {
                onSelectQuestion(node.data.questionId);
              }
            }}
            onNodeDragStop={onNodeDragStop}
            fitView
            fitViewOptions={{ padding: 0.2 }}
            nodesConnectable
            nodesDraggable
            deleteKeyCode={null}
            proOptions={{ hideAttribution: true }}
          >
            <BreakdownViewportFocus
              selectedBreakdownId={selectedBreakdownId}
              breakdowns={breakdowns}
              questions={questions}
            />
            <Background
              variant={BackgroundVariant.Dots}
              gap={18}
              size={1.2}
              color={isDarkMode ? "#39404e" : "#d7dbe3"}
            />
            <Controls />
            <MiniMap
              pannable
              zoomable
              className="quiz-flow-minimap"
              nodeColor={(node) => {
                if (node.data.kind === "report") return isDarkMode ? "#8b5cf6" : "#c4b5fd";
                if (node.data.kind === "breakdown") {
                  if (node.data.selected) return isDarkMode ? "#3b82f6" : "#2563eb";
                  return isDarkMode ? "#438466" : "#9bc5aa";
                }
                if (node.data.selected) return isDarkMode ? "#3b82f6" : "#2563eb";
                if (node.data.detached) return isDarkMode ? "#7c3aed" : "#8b5cf6";
                return isDarkMode ? "#438466" : "#6f9b83";
              }}
              nodeStrokeColor={isDarkMode ? "#e2e8f0" : "#ffffff"}
              nodeBorderRadius={4}
              nodeStrokeWidth={1.5}
              nodeComponent={QuizMiniMapNode}
              bgColor={isDarkMode ? "#20242d" : "#f8fafc"}
              maskColor={
                isDarkMode
                  ? "rgba(10, 12, 17, 0.22)"
                  : "rgba(226, 232, 240, 0.18)"
              }
              maskStrokeColor={
                isDarkMode
                  ? "rgba(255, 255, 255, 0.3)"
                  : "rgba(71, 85, 105, 0.32)"
              }
              maskStrokeWidth={1}
              style={{ width: 176, height: 108 }}
            />
          </ReactFlow>
        </div>
      )}
    </section>
  );
}
