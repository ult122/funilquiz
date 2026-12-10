"use client";

import * as React from "react";
import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
  type NodeTypes,
} from "@xyflow/react";
import { FileText, GitBranch } from "lucide-react";
import type { QuizQuestion } from "@/lib/quiz/types";
import { getNextQuestionId, wouldCreateFlowCycle } from "@/lib/quiz/flow";

interface FlowNodeData extends Record<string, unknown> {
  kind: "question" | "report";
  questionId: string | null;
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

function FlowNodeRenderer({ data }: NodeProps<FlowNode>) {
  if (data.kind === "report") {
    return (
      <div className="relative min-w-48 rounded-2xl border-2 border-violet-200 bg-violet-50/80 px-4 py-4 shadow-[0_8px_24px_rgba(20,20,25,0.07)]">
        <Handle
          type="target"
          position={Position.Left}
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
  selectedQuestionId: string | null,
  pendingSource: PendingSource | null,
  onChooseOption: (questionId: string, optionId: string) => void,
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
      title: "Relatório final",
      questionNumber: 0,
      selected: false,
      multipleChoice: false,
      detached: false,
      defaultRouteLabel: "",
      pendingOptionId: null,
      onChooseOption,
      onSetOptionRoute,
      options: [],
    },
  };
  return [...questionNodes, reportNode];
}

function createEdges(questions: QuizQuestion[]): Edge[] {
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
    const floatingAndUnlinked =
      question.appearance_config.flowDetached &&
      !incomingQuestionIds.has(question.id);
    if (question.options.length === 0 || question.type === "multiple_choice") {
      if (floatingAndUnlinked) return;
      edges.push({
        id: `${question.id}-default`,
        source: question.id,
        sourceHandle: "default",
        target: defaultTargetId,
        type: "smoothstep",
        markerEnd: { type: MarkerType.ArrowClosed },
        style: { stroke: "#94a3b8", strokeDasharray: "5 4" },
      });
      return;
    }

    question.options.forEach((option) => {
      const explicit = Boolean(option.next_question_id);
      if (floatingAndUnlinked && !explicit) return;
      const targetId = option.next_question_id ?? defaultTargetId;
      edges.push({
        id: `${question.id}-${option.id}`,
        source: question.id,
        sourceHandle: option.id,
        target: targetId,
        label: option.label,
        type: "smoothstep",
        markerEnd: { type: MarkerType.ArrowClosed },
        style: { stroke: explicit ? "#1d1d1f" : "#a5b1aa" },
        labelStyle: { fill: explicit ? "#1d4ed8" : "#64748b", fontSize: 10 },
        labelBgStyle: { fill: "#fff", fillOpacity: 0.9 },
      });
    });
  });
  return edges;
}

export function QuizFlowCanvas({
  questions,
  selectedQuestionId,
  onSelectQuestion,
  onSelectReport,
  onUpdateQuestion,
}: {
  questions: QuizQuestion[];
  selectedQuestionId: string | null;
  onSelectQuestion: (questionId: string) => void;
  onSelectReport: () => void;
  onUpdateQuestion: (
    questionId: string,
    updater: (question: QuizQuestion) => QuizQuestion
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
        selectedQuestionId,
        pendingSource,
        onChooseOption,
        setOptionRoute
      ),
    [
      onChooseOption,
      pendingSource,
      questions,
      selectedQuestionId,
      setOptionRoute,
    ]
  );
  const [nodes, setNodes, onNodesChange] =
    useNodesState<FlowNode>(initialNodes);
  const edges = React.useMemo(() => createEdges(questions), [questions]);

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
      if (node.data.kind !== "question" || !node.data.questionId) return;
      onUpdateQuestion(node.data.questionId, (question) => ({
        ...question,
        appearance_config: {
          ...question.appearance_config,
          flowPosition: node.position,
        },
      }));
    },
    [onUpdateQuestion]
  );

  return (
    <section className="flex h-full min-h-0 flex-col bg-[#f5f5f7]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e5ea] bg-white px-4 py-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[#424248]">
            <GitBranch className="h-4 w-4 text-[#1d1d1f]" />
            Fluxo de perguntas
          </h2>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Arraste o ponto da resposta até uma pergunta. Ou clique na
            resposta e depois na pergunta de destino.
          </p>
        </div>
        {pendingSource ? (
          <div className="flex items-center gap-2 text-[10px]">
            <span className="font-medium text-[#1d1d1f]">
              Resposta selecionada para ligar
            </span>
            <button
              type="button"
              onClick={() => setPendingSource(null)}
              className="rounded-lg border border-[#e5e5ea] px-2 py-1 text-slate-600 transition-colors hover:bg-[#f5f5f7]"
            >
              Cancelar
            </button>
          </div>
        ) : (
          <span className="text-[10px] text-slate-500">
            Ligações destacadas são ramificações personalizadas
          </span>
        )}
      </div>
      {flowError && (
        <p role="alert" className="border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-700">
          {flowError}
        </p>
      )}
      {questions.length === 0 ? (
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
              else if (node.data.questionId) onSelectQuestion(node.data.questionId);
            }}
            onNodeDragStop={onNodeDragStop}
            fitView
            fitViewOptions={{ padding: 0.2 }}
            nodesConnectable
            nodesDraggable
            deleteKeyCode={null}
            proOptions={{ hideAttribution: true }}
          >
            <Background />
            <Controls />
            <MiniMap pannable zoomable />
          </ReactFlow>
        </div>
      )}
    </section>
  );
}
