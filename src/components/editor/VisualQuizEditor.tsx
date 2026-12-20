"use client";

import * as React from "react";
import Link from "next/link";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowLeft, ArrowRight, BadgeAlert, BadgeCheck, Check, CircleAlert, CircleCheck, CircleDollarSign, CircleHelp, Copy, Eye, Flag, GripVertical, Heading, Heart, Image as ImageIcon, Info, Lightbulb, ListChecks, Loader2, Map as MapIcon, MessageCircle, MousePointerClick, Music2, PanelsTopLeft, Plus, Rows3, Save, SeparatorHorizontal, ShieldAlert, ShieldCheck, ShieldQuestion, SlidersHorizontal, Star, ThumbsUp, TriangleAlert, Type, Trash2, Video, Globe, ZoomIn, ZoomOut, ContactRound, Timer } from "lucide-react";
import { QUESTION_TYPE_META, type QuestionType, type QuizBreakdownScreen, type QuizCanvasBlock, type QuizColumnLayoutBlock, type QuizQuestion, type QuizRecord, type QuizSettingsConfig, type QuizThemeConfig } from "@/lib/quiz/types";
import { mergeSettingsConfig } from "@/lib/quiz/themes";
import { getAutoContrastColors } from "@/lib/quiz/themeStyles";
import { QuizMedia } from "@/components/media/QuizMedia";
import { BreakdownLoadingIndicator } from "@/components/player/BreakdownLoadingIndicator";
import { ImageUploadField } from "@/components/editor/ImageUploadField";
import { AudioUploadField } from "@/components/editor/AudioUploadField";
import { RichTextEditor } from "@/components/editor/RichTextEditor";
import { AnswerVariableConfig } from "@/components/editor/AnswerVariableConfig";
import { remapAnswerVariableOutputs } from "@/lib/quiz/answerVariables";
import { addQuestionOption, changeQuestionType, removeQuestionOption } from "@/lib/quiz/questionOptions";
import { sanitizeQuestionTitleHtml } from "@/lib/quiz/richText";
import { normalizeCustomDomain, normalizeGoogleAdsConversionId, normalizeGoogleAdsConversionLabel, normalizeMetaPixelId } from "@/lib/quiz/tracking";

type BlockType = QuizCanvasBlock["type"];

const BENEFIT_ICON_COMPONENTS = { check: Check, star: Star, arrow: ArrowRight, heart: Heart, shield: ShieldCheck } as const;

function BenefitIcon({ icon, color, className = "h-5 w-5" }: { icon?: QuizCanvasBlock["benefitIcon"]; color?: string; className?: string }) {
  const Icon = BENEFIT_ICON_COMPONENTS[icon ?? "check"];
  return <Icon aria-hidden="true" className={className} style={{ color }} />;
}

type QuizDomainInfo = {
  domain: { hostname: string; status: "pending" | "active"; verification: { domain: string; type: string; value: string; reason?: string }[] } | null;
  subdomainHostname: string | null;
  domainsConfigured: boolean;
  featureAvailable?: boolean;
};

function HelpTooltip({ text }: { text: string }) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLSpanElement>(null);

  React.useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !containerRef.current?.contains(event.target)) setOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return <span ref={containerRef} className="relative inline-flex shrink-0" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
    <button type="button" aria-label="Mais informações" aria-expanded={open} onClick={() => setOpen((value) => !value)} className="inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-400 hover:text-sky-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"><CircleHelp className="h-4 w-4" /></button>
    <span role="tooltip" className={`absolute right-0 top-full z-40 mt-2 w-56 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left text-[11px] font-normal leading-4 text-slate-700 shadow-lg transition-opacity ${open ? "visible opacity-100" : "invisible opacity-0"}`}>{text}</span>
  </span>;
}

function QuizDomainSettings({ quizId, canManage }: { quizId: string; canManage: boolean }) {
  const [info, setInfo] = React.useState<QuizDomainInfo | null>(null);
  const [hostname, setHostname] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);
  const invalidHostname = Boolean(hostname) && !normalizeCustomDomain(hostname);

  React.useEffect(() => {
    if (!canManage) {
      setLoading(false);
      return;
    }
    let active = true;
    void fetch(`/api/quizzes/${quizId}/domain`)
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Não foi possível carregar o domínio.");
        if (!active) return;
        setInfo(result as QuizDomainInfo);
        setHostname(result.domain?.hostname ?? "");
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Não foi possível carregar o domínio.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [canManage, quizId]);

  async function submit(action: "add" | "verify" | "remove") {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch(action === "verify" ? `/api/quizzes/${quizId}/domain/verify` : `/api/quizzes/${quizId}/domain`, {
        method: action === "remove" ? "DELETE" : "POST",
        ...(action === "add" ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ hostname }) } : {}),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Não foi possível atualizar o domínio.");
      setInfo((current) => current ? { ...current, domain: result.domain ?? null } : current);
      setHostname(result.domain?.hostname ?? (action === "remove" ? "" : hostname));
      setMessage(action === "remove" ? "Domínio removido." : action === "verify" ? "Verificação solicitada." : "Domínio cadastrado.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível atualizar o domínio.");
    } finally {
      setBusy(false);
    }
  }

  if (!canManage) return <p className="text-xs leading-5 text-slate-500">Somente a pessoa proprietária do quiz pode configurar o domínio.</p>;
  if (loading) return <p className="text-xs text-slate-500">Carregando domínio...</p>;
  if (!info) return <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error ?? "Não foi possível carregar o domínio."}</p>;
  if (info.featureAvailable === false) return <div className="rounded-xl border border-violet-200 bg-violet-50 p-3 text-xs leading-5 text-violet-950"><p className="font-semibold">Domínio próprio disponível nos planos pagos</p><a href="/planos" className="mt-2 inline-block font-semibold underline">Ver planos</a></div>;

  return <div className="space-y-3">
    {info.subdomainHostname && <div className="rounded-lg bg-slate-50 p-3 text-xs"><p className="font-semibold text-slate-700">Subdomínio gratuito</p><a href={`https://${info.subdomainHostname}`} target="_blank" rel="noreferrer" className="mt-1 block break-all text-sky-700 underline">https://{info.subdomainHostname}</a></div>}
    <p className="text-xs font-semibold text-slate-700">Domínio próprio</p>
    {info.domain ? <div className="space-y-2 rounded-lg border border-slate-200 p-3 text-xs">
      <a href={`https://${info.domain.hostname}`} target="_blank" rel="noreferrer" className="break-all text-sky-700 underline">https://{info.domain.hostname}</a>
      <p className={info.domain.status === "active" ? "text-emerald-700" : "text-amber-700"}>{info.domain.status === "active" ? "Ativo" : "Aguardando configuração do DNS"}</p>
      {info.domain.verification.map((record) => <p key={`${record.domain}:${record.type}:${record.value}`} className="break-all font-mono text-[10px] text-slate-600">{record.type} {record.domain} → {record.value}</p>)}
      {info.domain.status === "pending" && <button type="button" disabled={busy || !info.domainsConfigured} onClick={() => void submit("verify")} className="min-h-9 w-full rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 disabled:opacity-50">Verificar DNS</button>}
      <button type="button" disabled={busy} onClick={() => void submit("remove")} className="min-h-9 w-full rounded-lg border border-rose-200 px-3 text-xs font-semibold text-rose-700 disabled:opacity-50">Remover domínio</button>
    </div> : <>
      <label className="block text-xs font-medium text-slate-700">Domínio ou subdomínio<input type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-invalid={invalidHostname} value={hostname} onChange={(event) => setHostname(event.target.value)} placeholder="quiz.suaempresa.com.br" className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 px-3 text-xs" />{invalidHostname && <span className="mt-1 block text-[11px] text-rose-600">Informe um domínio válido, sem https:// ou caminho.</span>}</label>
      <button type="button" disabled={busy || !hostname || invalidHostname || !info.domainsConfigured} onClick={() => void submit("add")} className="min-h-10 w-full rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white disabled:opacity-50">{busy ? "Conectando..." : "Conectar domínio"}</button>
      {!info.domainsConfigured && <p className="text-[11px] leading-4 text-amber-700">A integração de domínios ainda não está configurada no servidor.</p>}
    </>}
    {error && <p role="alert" className="rounded-lg bg-rose-50 p-2 text-[11px] text-rose-700">{error}</p>}
    {message && <p role="status" className="rounded-lg bg-emerald-50 p-2 text-[11px] text-emerald-700">{message}</p>}
  </div>;
}

const PALETTE: { type: BlockType; label: string; description: string; icon: typeof Type }[] = [
  { type: "title", label: "Título", description: "Título principal", icon: Heading },
  { type: "text", label: "Texto", description: "Parágrafo ou chamada", icon: Type },
  { type: "image", label: "Imagem ou carrossel", description: "Foto, produto ou sequência de imagens", icon: ImageIcon },
  { type: "video", label: "Vídeo", description: "Apresentação ou demonstração", icon: Video },
  { type: "audio", label: "Áudio", description: "Depoimento ou mensagem de voz", icon: Music2 },
  { type: "button", label: "Botão com link", description: "Leve para WhatsApp ou checkout", icon: MousePointerClick },
  { type: "table", label: "Tabela", description: "Compare opções e dados", icon: Rows3 },
  { type: "columns", label: "Colunas", description: "Texto e imagem lado a lado", icon: PanelsTopLeft },
  { type: "alert", label: "Aviso", description: "Destaque uma informação", icon: BadgeAlert },
  { type: "arguments", label: "Argumentos", description: "Benefícios em destaque", icon: ThumbsUp },
  { type: "benefits", label: "Lista de benefícios", description: "Destaque cada benefício com um ícone", icon: ListChecks },
  { type: "testimonial", label: "Depoimento", description: "Prova social de cliente", icon: MessageCircle },
  { type: "faq", label: "Pergunta frequente", description: "Pergunta e resposta", icon: ShieldQuestion },
  { type: "offer", label: "Preço e oferta", description: "Apresente preço e condição especial", icon: CircleDollarSign },
  { type: "contact", label: "Contato", description: "Adicione um canal de atendimento", icon: ContactRound },
  { type: "logo", label: "Selo e logotipo", description: "Exiba uma marca ou selo de confiança", icon: BadgeCheck },
  { type: "guarantee", label: "Garantia", description: "Destaque o prazo de garantia", icon: BadgeCheck },
  { type: "countdown", label: "Contador regressivo", description: "Crie urgência com tempo limitado", icon: Timer },
  { type: "divider", label: "Divisor", description: "Separador visual", icon: SeparatorHorizontal },
  { type: "loading", label: "Carregamento", description: "Revela o conteúdo seguinte após carregar", icon: Loader2 },
];

function createBlock(type: BlockType): QuizCanvasBlock {
  const id = crypto.randomUUID();
  if (type === "title") return { id, type, content: "Novo título" };
  if (type === "text") return { id, type, content: "Escreva seu texto aqui." };
  if (type === "image") return { id, type, content: "", imageUrl: "" };
  if (type === "video") return { id, type, content: "" };
  if (type === "audio") return { id, type, content: "" };
  if (type === "button") return { id, type, content: "Saiba mais", url: "", buttonAction: "continue", buttonSize: "medium", buttonEmoji: "" };
  if (type === "table") return { id, type, content: "", tableHeaders: ["Item", "Descrição"], tableRows: [["Benefício", "Detalhe"]] };
  if (type === "columns") return { id, type, content: "", columnsLayout: { id: crypto.randomUUID(), columns: 2, items: [{ id: crypto.randomUUID(), type: "text", text: "Texto da coluna 1", imageUrl: null }, { id: crypto.randomUUID(), type: "text", text: "Texto da coluna 2", imageUrl: null }] } };
  if (type === "alert") return { id, type, content: "Informação importante", alertIcon: "warning", alertBackgroundColor: "#fffbeb" };
  if (type === "arguments") return { id, type, content: "Benefício principal\nOutro benefício\nMais um diferencial" };
  if (type === "benefits") return { id, type, content: "Acesso imediato\nSuporte especializado\nGarantia de satisfação", benefitIcon: "check", benefitColor: "#16a34a" };
  if (type === "testimonial") return { id, type, content: "“Conte aqui o que o cliente achou.”\nNome do cliente" };
  if (type === "faq") return { id, type, content: "Sua pergunta?\nEscreva a resposta aqui." };
  if (type === "offer") return { id, type, content: "Oferta especial", offerPrice: "R$ 97,00", offerPreviousPrice: "R$ 197,00" };
  if (type === "contact") return { id, type, content: "Fale com nossa equipe", contactChannel: "whatsapp", contactValue: "5511999999999" };
  if (type === "logo") return { id, type, content: "Selo ou logotipo", imageUrl: "" };
  if (type === "guarantee") return { id, type, content: "Seu investimento protegido", guaranteeDays: 7 };
  if (type === "countdown") return { id, type, content: "Esta condição termina em", countdownSeconds: 600 };
  if (type === "loading") return { id, type, content: "", loadingDurationSeconds: 5, loadingIndicatorStyle: "linear" };
  return { id, type, content: "" };
}

function createStepButton(id: string, content: string): QuizCanvasBlock {
  return { id, type: "button", content: content || "Continuar", buttonAction: "continue", buttonSize: "medium", buttonEmoji: "" };
}

function removeBreakdownCopySuffix(value: string) {
  const plainText = value.replace(/<[^>]*>/g, "").replace(/&nbsp;|&#160;/gi, " ").trim();
  if (/^breaking\s+down(?:\s*\(\s*c[oó]pia\s*\)|\s+c[oó]pia)?$/i.test(plainText)) return "";
  return value.replace(/\s*(?:\(\s*c[oó]pia\s*\)|c[oó]pia)\s*(?=(?:<\/[^>]+>)*\s*$)/i, "").trimEnd();
}

function cloneCanvasBlocks(blocks: QuizCanvasBlock[] = []) {
  return blocks.map((block) => ({
    ...structuredClone(block),
    id: crypto.randomUUID(),
    ...(block.columnsLayout ? {
      columnsLayout: {
        ...structuredClone(block.columnsLayout),
        id: crypto.randomUUID(),
        items: block.columnsLayout.items.map((item) => ({ ...item, id: crypto.randomUUID() })),
      },
    } : {}),
  }));
}

function remapContentOrder(order: string[] | undefined, idMaps: Record<string, Map<string, string>>) {
  return order?.map((key) => {
    const separator = key.indexOf(":");
    if (separator < 0) return key;
    const kind = key.slice(0, separator);
    const oldId = key.slice(separator + 1);
    return idMaps[kind]?.has(oldId) ? `${kind}:${idMaps[kind].get(oldId)}` : key;
  });
}

const ALERT_ICON_CHOICES = [
  { value: "info", label: "Informação", Icon: Info },
  { value: "warning", label: "Atenção", Icon: TriangleAlert },
  { value: "danger", label: "Perigo", Icon: ShieldAlert },
  { value: "flag", label: "Bandeira vermelha", Icon: Flag },
  { value: "success", label: "Sucesso", Icon: CircleCheck },
  { value: "tip", label: "Dica", Icon: Lightbulb },
] as const;

function QuizAlertIcon({ icon, className, color }: { icon?: QuizCanvasBlock["alertIcon"]; className: string; color?: string }) {
  const Icon = ALERT_ICON_CHOICES.find((choice) => choice.value === icon)?.Icon ?? CircleAlert;
  return <Icon className={className} style={color ? { color } : undefined} aria-hidden="true" />;
}

function PaletteItem({ item, onAdd }: { item: (typeof PALETTE)[number]; onAdd: (type: BlockType) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `palette:${item.type}`, data: { blockType: item.type } });
  const Icon = item.icon;
  return (
    <button ref={setNodeRef} type="button" onClick={() => onAdd(item.type)} {...listeners} {...attributes}
      className={`flex min-h-[58px] w-full touch-none items-center gap-3 rounded-xl border bg-white px-3 text-left transition hover:border-sky-300 hover:bg-sky-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${isDragging ? "opacity-40" : "border-slate-200"}`}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700"><Icon className="h-4 w-4" /></span>
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-900">{item.label}</span><span className="mt-0.5 block text-xs text-slate-500">{item.description}</span></span>
      <Plus className="h-4 w-4 text-slate-400" />
    </button>
  );
}

function SortableCanvasBlock({ block, selected, onSelect, onDuplicate, onRemove, children }: { block: QuizCanvasBlock; selected: boolean; onSelect: () => void; onDuplicate: () => void; onRemove: () => void; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: block.id });
  return (
    <div ref={setNodeRef} data-preview-block={block.id} style={{ transform: CSS.Transform.toString(transform), transition }} onClick={onSelect}
      className={`group relative cursor-pointer rounded-xl border-2 p-3 transition-colors ${selected ? "border-sky-500 bg-sky-50/40" : "border-transparent hover:border-slate-200"} ${isDragging ? "z-10 opacity-60 shadow-xl" : ""}`}>
      <button type="button" {...attributes} {...listeners} onClick={(event) => event.stopPropagation()} aria-label="Arrastar bloco" className="absolute -left-3 top-1/2 z-10 flex h-8 w-7 -translate-y-1/2 touch-none items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 opacity-0 shadow-sm transition group-hover:opacity-100 focus:opacity-100"><GripVertical className="h-4 w-4" /></button>
      {children}
      {selected && <span className="absolute -top-2.5 left-3 rounded bg-sky-600 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">{PALETTE.find((item) => item.type === block.type)?.label ?? "Bloco"}</span>}
      {selected && <div className="absolute -top-3 right-2 z-20 flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm">
        <button type="button" aria-label="Duplicar bloco" title="Duplicar bloco" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); onDuplicate(); }} className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-sky-50 hover:text-sky-700"><Copy className="h-3.5 w-3.5" /></button>
        <button type="button" aria-label="Excluir bloco" title="Excluir bloco" onPointerDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); onRemove(); }} className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button>
      </div>}
    </div>
  );
}

function DropCanvas({ children, backgroundColor, fullBleed }: { children: React.ReactNode; backgroundColor: string; fullBleed: boolean }) {
  const { isOver, setNodeRef } = useDroppable({ id: "visual-canvas-drop" });
  return <div ref={setNodeRef} style={{ backgroundColor: fullBleed ? "transparent" : backgroundColor }} className={`min-h-[580px] p-6 transition sm:p-9 ${fullBleed ? "rounded-none border-0 shadow-none" : "rounded-[28px] border border-slate-200 shadow-[0_18px_60px_-32px_rgba(15,23,42,.32)]"} ${isOver ? "ring-4 ring-sky-300/70" : ""}`}>{children}</div>;
}

function QuestionAnchor({ children, onRectChange }: { children: React.ReactNode; onRectChange: (rect: DOMRect | null) => void }) {
  const { isOver, setNodeRef } = useDroppable({ id: "visual-question-anchor" });
  return <div data-preview-question ref={(node) => { setNodeRef(node); onRectChange(node?.getBoundingClientRect() ?? null); }} className={`rounded-2xl transition-shadow ${isOver ? "ring-4 ring-violet-300/70" : ""}`}>{children}</div>;
}

function ColumnMediaDropTarget({ blockId, itemId, children }: { blockId: string; itemId: string; children: React.ReactNode }) {
  const { isOver, setNodeRef } = useDroppable({ id: `column-media:${blockId}:${itemId}`, data: { columnMediaDrop: true, columnBlockId: blockId, columnItemId: itemId } });
  return <div ref={setNodeRef} className={`relative min-w-0 rounded-xl transition ${isOver ? "ring-4 ring-sky-400 ring-offset-2" : ""}`}>{children}{isOver && <span className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-xl bg-sky-500/15 text-xs font-bold text-sky-900">Solte a imagem ou vídeo aqui</span>}</div>;
}

function SortableFlowItem({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id, data: { flowItem: true } });
  return <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={`group relative ${isDragging ? "z-10 opacity-60" : ""}`}><button type="button" {...attributes} {...listeners} onClick={(event) => event.stopPropagation()} aria-label="Arrastar quadro" className="absolute -left-1 top-1/2 z-10 flex h-7 w-5 -translate-y-1/2 touch-none items-center justify-center rounded text-slate-400 opacity-0 transition group-hover:opacity-100 focus:opacity-100"><GripVertical className="h-3.5 w-3.5" /></button><div className="pl-3">{children}</div></div>;
}

export function VisualQuizEditor({ initialQuiz, initialQuestions, canUseTracking, canManageDomain }: { initialQuiz: QuizRecord; initialQuestions: QuizQuestion[]; canUseTracking: boolean; canManageDomain: boolean }) {
  const initialSettings = React.useMemo(() => {
    const merged = mergeSettingsConfig(initialQuiz.settings_config);
    return {
      ...merged,
      breakdowns: merged.breakdowns.map((screen) => ({
        ...screen,
        title: removeBreakdownCopySuffix(screen.title),
        titleHtml: screen.titleHtml ? removeBreakdownCopySuffix(screen.titleHtml) || undefined : undefined,
      })),
    };
  }, [initialQuiz.settings_config]);
  const legacyFullBleed = Boolean(initialSettings.welcome.hideContentCard)
    && initialQuestions.every((question) => question.appearance_config.hideContentCard === true);
  const initialFullBleed = legacyFullBleed
    && initialSettings.breakdowns.every((screen) => (screen.hideContentCard ?? legacyFullBleed) === true)
    && (initialSettings.ending.hideContentCard ?? legacyFullBleed)
    && (initialSettings.report.hideContentCard ?? legacyFullBleed);
  const [settings, setSettings] = React.useState<QuizSettingsConfig>(() => ({
    ...initialSettings,
    breakdowns: initialSettings.breakdowns.map((screen) => ({ ...screen, hideContentCard: screen.hideContentCard ?? legacyFullBleed })),
    ending: { ...initialSettings.ending, hideContentCard: initialSettings.ending.hideContentCard ?? legacyFullBleed },
    report: { ...initialSettings.report, hideContentCard: initialSettings.report.hideContentCard ?? legacyFullBleed },
  }));
  const [theme, setTheme] = React.useState<QuizThemeConfig>(() => {
    return initialQuiz.theme_config.autoTextContrast
      ? { ...initialQuiz.theme_config, ...getAutoContrastColors(initialFullBleed ? initialQuiz.theme_config.backgroundColor : initialQuiz.theme_config.surfaceColor) }
      : initialQuiz.theme_config;
  });
  const [questions, setQuestions] = React.useState(initialQuestions);
  const [fullBleed, setFullBleed] = React.useState(initialFullBleed);
  const [activeStep, setActiveStep] = React.useState("welcome");
  const [settingsPanelOpen, setSettingsPanelOpen] = React.useState(false);
  const [previewZoom, setPreviewZoom] = React.useState(1);
  const [showPreviewMap, setShowPreviewMap] = React.useState(true);
  const previewScrollRef = React.useRef<HTMLElement>(null);
  const [previewViewport, setPreviewViewport] = React.useState({ top: 0, height: 1, total: 1 });
  const [questionType, setQuestionType] = React.useState<QuestionType | "breaking_down">("single_choice");
  const [blocksByStep, setBlocksByStep] = React.useState<Record<string, QuizCanvasBlock[]>>(() => {
    const questionBlocks = Object.fromEntries(initialQuestions.map((question) => {
      const blocks = [...(question.appearance_config.canvasBlocks ?? [])];
      const hasButton = blocks.some((block) => block.type === "button") || (question.appearance_config.questionBottomBlocks ?? []).some((block) => block.type === "button");
      if (!hasButton && question.appearance_config.buttonPosition === "before_question") blocks.push(createStepButton(`default-button-${question.id}`, question.appearance_config.buttonText || "Continuar"));
      return [question.id, blocks];
    }));
    const breakdownBlocks = Object.fromEntries(initialSettings.breakdowns.map((screen) => {
      const blocks = [...(screen.canvasBlocks ?? [])];
      const hasButton = blocks.some((block) => block.type === "button") || (screen.canvasBottomBlocks ?? []).some((block) => block.type === "button");
      if (!hasButton && screen.buttonPosition === "before_content") blocks.push(createStepButton(`default-button-${screen.id}`, screen.buttonText || "Continuar"));
      return [`breakdown:${screen.id}`, blocks];
    }));
    const welcome = [...(initialSettings.welcome.canvasBlocks ?? [
      { id: "welcome-title", type: "title" as const, content: initialSettings.welcome.title },
      { id: "welcome-text", type: "text" as const, content: initialSettings.welcome.description },
      ...(initialSettings.welcome.imageUrl ? [{ id: "welcome-image", type: "image" as const, content: "", imageUrl: initialSettings.welcome.imageUrl }] : []),
    ])];
    if (!welcome.some((block) => block.type === "button")) {
      const button = createStepButton("default-button-welcome", initialSettings.welcome.buttonText);
      if (initialSettings.welcome.buttonPosition === "before_content") welcome.unshift(button);
      else welcome.push(button);
    }
    return { welcome, ...questionBlocks, ...breakdownBlocks };
  });
  const [bottomBlocksByStep, setBottomBlocksByStep] = React.useState<Record<string, QuizCanvasBlock[]>>(() => Object.fromEntries([
    ...initialQuestions.map((question) => {
      const blocks = [...(question.appearance_config.questionBottomBlocks ?? [])];
      if (question.appearance_config.buttonPosition !== "before_question" && ![...(question.appearance_config.canvasBlocks ?? []), ...blocks].some((block) => block.type === "button")) blocks.push(createStepButton(`default-button-${question.id}`, question.appearance_config.buttonText || "Continuar"));
      return [question.id, blocks];
    }),
    ...initialSettings.breakdowns.map((screen) => {
      const blocks = [...(screen.canvasBottomBlocks ?? [])];
      if (screen.buttonPosition !== "before_content" && ![...(screen.canvasBlocks ?? []), ...blocks].some((block) => block.type === "button")) blocks.push(createStepButton(`default-button-${screen.id}`, screen.buttonText || "Continuar"));
      return [`breakdown:${screen.id}`, blocks];
    }),
  ]));
  const previewMapRef = React.useRef<HTMLDivElement>(null);
  const blocks = blocksByStep[activeStep] ?? [];
  const bottomBlocks = bottomBlocksByStep[activeStep] ?? [];
  const activeQuestion = questions.find((question) => question.id === activeStep) ?? null;
  const activeBreakdown = settings.breakdowns.find((screen) => activeStep === `breakdown:${screen.id}`) ?? null;
  const flowItems = React.useMemo((): ({ kind: "question"; item: QuizQuestion } | { kind: "breakdown"; item: QuizBreakdownScreen })[] => [
    ...settings.breakdowns.filter((screen) => screen.afterQuestionId === null).map((item) => ({ kind: "breakdown" as const, item })),
    ...questions.flatMap((question) => [
      { kind: "question" as const, item: question },
      ...settings.breakdowns.filter((screen) => screen.afterQuestionId === question.id).map((item) => ({ kind: "breakdown" as const, item })),
    ]),
    ...settings.breakdowns.filter((screen) => screen.afterQuestionId !== null && !questions.some((question) => question.id === screen.afterQuestionId)).map((item) => ({ kind: "breakdown" as const, item })),
  ], [questions, settings.breakdowns]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [selectedZone, setSelectedZone] = React.useState<"above" | "below">("above");
  const questionAnchorRect = React.useRef<DOMRect | null>(null);
  const [saveState, setSaveState] = React.useState<"saved" | "dirty" | "saving" | "error">("saved");
  const [quizStatus, setQuizStatus] = React.useState(initialQuiz.status);
  const [publishing, setPublishing] = React.useState(false);
  const [message, setMessage] = React.useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 7 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const selected = [...blocks, ...bottomBlocks].find((block) => block.id === selectedId) ?? null;
  const previewMapItems = [
    ...blocks.map((block) => ({ id: block.id, kind: "block" as const, blockType: block.type, label: PALETTE.find((item) => item.type === block.type)?.label ?? "Elemento", zone: "above" as const })),
    ...(activeBreakdown ? [{ id: "breakdown-content", kind: "breakdown" as const, blockType: "breakdown", label: "Conteúdo Breaking Down", zone: "above" as const }] : []),
    ...(activeQuestion ? [{ id: "visual-question-anchor", kind: "question" as const, blockType: "question", label: "Pergunta", zone: "above" as const }] : []),
    ...bottomBlocks.map((block) => ({ id: block.id, kind: "block" as const, blockType: block.type, label: PALETTE.find((item) => item.type === block.type)?.label ?? "Elemento", zone: "below" as const })),
  ];
  const previewViewportHeightPercent = Math.max(14, Math.min(100, previewViewport.height / Math.max(1, previewViewport.total) * 100));
  const previewViewportTopPercent = Math.min(100 - previewViewportHeightPercent, previewViewport.top / Math.max(1, previewViewport.total - previewViewport.height) * (100 - previewViewportHeightPercent));

  function scrollPreviewFromMap(event: React.MouseEvent<HTMLDivElement> | React.PointerEvent<HTMLDivElement>) {
    const map = previewMapRef.current;
    const preview = previewScrollRef.current;
    if (!map || !preview) return;
    const rect = map.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    preview.scrollTo({ top: ratio * Math.max(0, preview.scrollHeight - preview.clientHeight), behavior: "smooth" });
  }

  function updatePreviewViewport(element: HTMLElement) {
    setPreviewViewport({ top: element.scrollTop, height: element.clientHeight, total: element.scrollHeight });
  }

  React.useEffect(() => {
    const preview = previewScrollRef.current;
    if (!preview) return;
    const update = () => updatePreviewViewport(preview);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(preview);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [activeStep, blocks.length, bottomBlocks.length, previewZoom, showPreviewMap]);

  function updateBlocks(updater: (current: QuizCanvasBlock[]) => QuizCanvasBlock[], zone: "above" | "below" = selectedZone) {
    const setBlocks = zone === "above" ? setBlocksByStep : setBottomBlocksByStep;
    setBlocks((current) => ({ ...current, [activeStep]: updater(current[activeStep] ?? []) }));
    setSaveState("dirty");
  }

  const addBlock = React.useCallback((type: BlockType, index = blocks.length, zone: "above" | "below" = "above") => {
    const next = createBlock(type);
    const setBlocks = zone === "above" ? setBlocksByStep : setBottomBlocksByStep;
    setBlocks((current) => {
      const currentBlocks = current[activeStep] ?? [];
      return { ...current, [activeStep]: [...currentBlocks.slice(0, index), next, ...currentBlocks.slice(index)] };
    });
    setSelectedId(next.id);
    setSelectedZone(zone);
    setSaveState("dirty");
  }, [activeStep, blocks.length, bottomBlocks.length]);

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over) return;
    const activeFlowIndex = flowItems.findIndex((entry) => `flow:${entry.kind}:${entry.item.id}` === String(active.id));
    if (activeFlowIndex >= 0) {
      const targetFlowIndex = flowItems.findIndex((entry) => `flow:${entry.kind}:${entry.item.id}` === String(over.id));
      if (targetFlowIndex >= 0) reorderFlowItems(activeFlowIndex, targetFlowIndex);
      return;
    }
    const columnTarget = over.data.current?.columnMediaDrop
      ? { blockId: String(over.data.current.columnBlockId), itemId: String(over.data.current.columnItemId) }
      : null;
    if (columnTarget) {
      const paletteMediaType = active.data.current?.blockType as BlockType | undefined;
      const sourceBlock = [...blocks, ...bottomBlocks].find((block) => block.id === String(active.id));
      const mediaType = paletteMediaType === "image" || paletteMediaType === "video"
        ? paletteMediaType
        : sourceBlock?.type === "image" || sourceBlock?.type === "video" ? sourceBlock.type : null;
      if (!mediaType) return;
      const imageUrl = paletteMediaType ? "" : sourceBlock?.type === "image" ? sourceBlock.imageUrl ?? "" : sourceBlock?.content ?? "";
      const updateColumn = (items: QuizCanvasBlock[]) => items.map((block) => block.id !== columnTarget.blockId || block.type !== "columns" || !block.columnsLayout
        ? block
        : { ...block, columnsLayout: { ...block.columnsLayout, items: block.columnsLayout.items.map((item) => item.id === columnTarget.itemId ? { ...item, type: mediaType, imageUrl } : item) } });
      setBlocksByStep((current) => ({ ...current, [activeStep]: updateColumn(current[activeStep] ?? []).filter((block) => block.id !== sourceBlock?.id) }));
      setBottomBlocksByStep((current) => ({ ...current, [activeStep]: updateColumn(current[activeStep] ?? []).filter((block) => block.id !== sourceBlock?.id) }));
      setSelectedId(columnTarget.blockId);
      setSelectedZone(bottomBlocks.some((block) => block.id === columnTarget.blockId) ? "below" : "above");
      setSaveState("dirty");
      return;
    }
    const paletteType = active.data.current?.blockType as BlockType | undefined;
    if (paletteType) {
      const bottomTargetIndex = bottomBlocks.findIndex((block) => block.id === String(over.id));
      if (bottomTargetIndex >= 0) {
        addBlock(paletteType, bottomTargetIndex, "below");
        return;
      }
      const paletteRect = active.rect.current.translated;
      const paletteCenterY = paletteRect ? paletteRect.top + paletteRect.height / 2 : null;
      const anchorMidpoint = questionAnchorRect.current ? questionAnchorRect.current.top + questionAnchorRect.current.height / 2 : null;
      if (activeQuestion && paletteCenterY !== null && anchorMidpoint !== null && paletteCenterY > anchorMidpoint) {
        addBlock(paletteType, bottomBlocks.length, "below");
        return;
      }
      const targetIndex = blocks.findIndex((block) => block.id === String(over.id));
      addBlock(paletteType, targetIndex < 0 ? blocks.length : targetIndex);
      return;
    }
    if (active.id === over.id) return;
    const bottomFrom = bottomBlocks.findIndex((block) => block.id === String(active.id));
    const bottomTo = bottomBlocks.findIndex((block) => block.id === String(over.id));
    const from = blocks.findIndex((block) => block.id === String(active.id));
    const to = blocks.findIndex((block) => block.id === String(over.id));
    if (activeBreakdown && from >= 0 && bottomTo >= 0) {
      const movedBlock = blocks[from];
      setBlocksByStep((current) => ({ ...current, [activeStep]: (current[activeStep] ?? []).filter((_, index) => index !== from) }));
      setBottomBlocksByStep((current) => ({ ...current, [activeStep]: [...(current[activeStep] ?? []).slice(0, bottomTo), movedBlock, ...(current[activeStep] ?? []).slice(bottomTo)] }));
      setSelectedZone("below");
      setSaveState("dirty");
      return;
    }
    if (activeBreakdown && bottomFrom >= 0 && to >= 0) {
      const movedBlock = bottomBlocks[bottomFrom];
      setBottomBlocksByStep((current) => ({ ...current, [activeStep]: (current[activeStep] ?? []).filter((_, index) => index !== bottomFrom) }));
      setBlocksByStep((current) => ({ ...current, [activeStep]: [...(current[activeStep] ?? []).slice(0, to), movedBlock, ...(current[activeStep] ?? []).slice(to)] }));
      setSelectedZone("above");
      setSaveState("dirty");
      return;
    }
    const translatedRect = active.rect.current.translated;
    const draggedCenterY = translatedRect ? translatedRect.top + translatedRect.height / 2 : null;
    const anchorMidpoint = questionAnchorRect.current ? questionAnchorRect.current.top + questionAnchorRect.current.height / 2 : null;
    const overQuestion = String(over.id) === "visual-question-anchor" || String(over.id) === "visual-canvas-drop";
    const crossingBelowQuestion = Boolean(activeQuestion && overQuestion && draggedCenterY !== null && anchorMidpoint !== null && draggedCenterY > anchorMidpoint);
    const crossingAboveQuestion = Boolean(activeQuestion && overQuestion && draggedCenterY !== null && anchorMidpoint !== null && draggedCenterY < anchorMidpoint);

    if (from >= 0 && bottomTo >= 0) {
      const movedBlock = blocks[from];
      setBlocksByStep((current) => ({ ...current, [activeStep]: (current[activeStep] ?? []).filter((_, index) => index !== from) }));
      setBottomBlocksByStep((current) => ({ ...current, [activeStep]: [...(current[activeStep] ?? []).slice(0, bottomTo), movedBlock, ...(current[activeStep] ?? []).slice(bottomTo)] }));
      setSelectedZone("below");
      setSaveState("dirty");
      return;
    }
    if (bottomFrom >= 0 && to >= 0) {
      const movedBlock = bottomBlocks[bottomFrom];
      setBottomBlocksByStep((current) => ({ ...current, [activeStep]: (current[activeStep] ?? []).filter((_, index) => index !== bottomFrom) }));
      setBlocksByStep((current) => ({ ...current, [activeStep]: [...(current[activeStep] ?? []).slice(0, to), movedBlock, ...(current[activeStep] ?? []).slice(to)] }));
      setSelectedZone("above");
      setSaveState("dirty");
      return;
    }
    if (from >= 0 && crossingBelowQuestion) {
      const movedBlock = blocks[from];
      setBlocksByStep((current) => ({ ...current, [activeStep]: (current[activeStep] ?? []).filter((_, index) => index !== from) }));
      setBottomBlocksByStep((current) => ({ ...current, [activeStep]: [movedBlock, ...(current[activeStep] ?? [])] }));
      setSelectedZone("below");
      setSaveState("dirty");
      return;
    }
    if (bottomFrom >= 0 && crossingAboveQuestion) {
      const movedBlock = bottomBlocks[bottomFrom];
      setBottomBlocksByStep((current) => ({ ...current, [activeStep]: (current[activeStep] ?? []).filter((_, index) => index !== bottomFrom) }));
      setBlocksByStep((current) => ({ ...current, [activeStep]: [...(current[activeStep] ?? []), movedBlock] }));
      setSelectedZone("above");
      setSaveState("dirty");
      return;
    }
    if (bottomFrom >= 0 && overQuestion && !crossingAboveQuestion) {
      updateBlocks((current) => arrayMove(current, bottomFrom, 0), "below");
      return;
    }
    if (from >= 0 && overQuestion && !crossingBelowQuestion) {
      updateBlocks((current) => arrayMove(current, from, current.length - 1), "above");
      return;
    }
    if (bottomFrom >= 0 && bottomTo >= 0) {
      updateBlocks((current) => arrayMove(current, bottomFrom, bottomTo), "below");
      return;
    }
    if (from >= 0 && to >= 0) {
      updateBlocks((current) => arrayMove(current, from, to));
    }
  }

  function updateSelected(patch: Partial<QuizCanvasBlock>) {
    if (!selected) return;
    updateBlocks((current) => current.map((block) => block.id === selected.id ? { ...block, ...patch } : block));
  }

  function updateDefaultButton(stepId: string, patch: { content?: string; zone?: "above" | "below" }) {
    const buttonStepId = stepId.startsWith("breakdown:") ? stepId.slice("breakdown:".length) : stepId;
    const buttonId = `default-button-${buttonStepId}`;
    const button = [...(blocksByStep[stepId] ?? []), ...(bottomBlocksByStep[stepId] ?? [])].find((block) => block.id === buttonId);
    if (!button) return;
    const updated = { ...button, ...(patch.content !== undefined ? { content: patch.content } : {}) };
    if (patch.zone) {
      setBlocksByStep((current) => ({ ...current, [stepId]: patch.zone === "above" ? [...(current[stepId] ?? []).filter((block) => block.id !== buttonId), updated] : (current[stepId] ?? []).filter((block) => block.id !== buttonId) }));
      setBottomBlocksByStep((current) => ({ ...current, [stepId]: patch.zone === "below" ? [...(current[stepId] ?? []).filter((block) => block.id !== buttonId), updated] : (current[stepId] ?? []).filter((block) => block.id !== buttonId) }));
    } else {
      setBlocksByStep((current) => ({ ...current, [stepId]: (current[stepId] ?? []).map((block) => block.id === buttonId ? updated : block) }));
      setBottomBlocksByStep((current) => ({ ...current, [stepId]: (current[stepId] ?? []).map((block) => block.id === buttonId ? updated : block) }));
    }
  }

  function updateWelcomeButton(patch: Partial<QuizSettingsConfig["welcome"]>) {
    setSettings((current) => ({ ...current, welcome: { ...current.welcome, ...patch } }));
    if (patch.buttonText !== undefined) updateDefaultButton("welcome", { content: patch.buttonText });
    if (patch.buttonPosition !== undefined) {
      const button = (blocksByStep.welcome ?? []).find((block) => block.id === "default-button-welcome");
      if (button) setBlocksByStep((current) => {
        const rest = (current.welcome ?? []).filter((block) => block.id !== button.id);
        return { ...current, welcome: patch.buttonPosition === "before_content" ? [button, ...rest] : [...rest, button] };
      });
    }
    setSaveState("dirty");
  }

  function updateSelectedColumns(updater: (layout: QuizColumnLayoutBlock) => QuizColumnLayoutBlock) {
    if (!selected || selected.type !== "columns") return;
    const layout = selected.columnsLayout ?? { id: crypto.randomUUID(), columns: 2 as const, items: [] };
    updateSelected({ columnsLayout: updater(layout) });
  }

  async function save(): Promise<boolean> {
    setSaveState("saving");
    setMessage(null);
    const nextSettings = { ...settings, welcome: { ...settings.welcome, canvasBlocks: blocksByStep.welcome ?? [] }, breakdowns: settings.breakdowns.map((screen) => ({ ...screen, canvasBlocks: blocksByStep[`breakdown:${screen.id}`] ?? [], canvasBottomBlocks: bottomBlocksByStep[`breakdown:${screen.id}`] ?? [] })) };
    const nextQuestions = questions.map((question) => ({ ...question, appearance_config: { ...question.appearance_config, canvasBlocks: blocksByStep[question.id] ?? [], questionBottomBlocks: bottomBlocksByStep[question.id] ?? [] } }));
    try {
      const response = await fetch(`/api/quizzes/${initialQuiz.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings_config: nextSettings, theme_config: theme, questions: nextQuestions }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Não foi possível salvar o editor.");
      setSettings(nextSettings);
      setSaveState("saved");
      setMessage("Alterações salvas.");
      return true;
    } catch (error) {
      setSaveState("error");
      setMessage(error instanceof Error ? error.message : "Falha ao salvar.");
      return false;
    }
  }

  function removeSelected() {
    if (!selected) return;
    const currentZoneBlocks = selectedZone === "above" ? blocks : bottomBlocks;
    const remaining = currentZoneBlocks.filter((block) => block.id !== selected.id);
    updateBlocks(() => remaining, selectedZone);
    const otherZone = selectedZone === "above" ? bottomBlocks : blocks;
    setSelectedId(remaining[0]?.id ?? otherZone[0]?.id ?? null);
    if (remaining.length === 0 && otherZone.length > 0) setSelectedZone(selectedZone === "above" ? "below" : "above");
  }

  function duplicateSelected() {
    if (!selected) return;
    const duplicate = cloneCanvasBlocks([selected])[0];
    updateBlocks((current) => {
      const index = current.findIndex((block) => block.id === selected.id);
      return index < 0 ? current : [...current.slice(0, index + 1), duplicate, ...current.slice(index + 1)];
    }, selectedZone);
    setSelectedId(duplicate.id);
  }

  const selectedPaletteItem = selected ? PALETTE.find((item) => item.type === selected.type) : null;

  function addQuestion() {
    if (questionType === "breaking_down") return;
    const id = crypto.randomUUID();
    const hasOptions = QUESTION_TYPE_META[questionType].hasOptions;
    const newQuestion: QuizQuestion = {
      id,
      quiz_id: initialQuiz.id,
      position: questions.length,
      type: questionType,
      title: "Escreva sua pergunta",
      description: null,
      required: true,
      media_url: null,
      validation_config: {},
      appearance_config: { hideContentCard: fullBleed, buttonPosition: "after_question" },
      behavior_config: {},
      options: hasOptions ? ["Opção 1", "Opção 2"].map((label, position) => ({
        id: crypto.randomUUID(), question_id: id, position, label, value: label, image_url: null, score: 0, next_question_id: null,
      })) : [],
    };
    setQuestions((current) => [...current, newQuestion]);
    setBlocksByStep((current) => ({ ...current, [id]: [] }));
    setBottomBlocksByStep((current) => ({ ...current, [id]: [createStepButton(`default-button-${id}`, "Continuar")] }));
    setActiveStep(id);
    setSelectedId(null);
    setSaveState("dirty");
  }

  function duplicateQuestion(questionId: string) {
    const sourceIndex = questions.findIndex((question) => question.id === questionId);
    const source = questions[sourceIndex];
    if (!source) return;
    const id = crypto.randomUUID();
    const textIds = new Map<string, string>();
    const imageIds = new Map<string, string>();
    const extraTexts = source.appearance_config.extraTexts?.map((item) => {
      const nextId = crypto.randomUUID();
      textIds.set(item.id, nextId);
      return { ...structuredClone(item), id: nextId };
    });
    const extraImages = source.appearance_config.extraImages?.map((item) => {
      const nextId = crypto.randomUUID();
      imageIds.set(item.id, nextId);
      return { ...item, id: nextId };
    });
    const canvasBlocks = cloneCanvasBlocks(blocksByStep[questionId] ?? source.appearance_config.canvasBlocks ?? []).map((block) => block.id.startsWith("default-button-") ? { ...block, id: `default-button-${id}` } : block);
    const questionBottomBlocks = cloneCanvasBlocks(bottomBlocksByStep[questionId] ?? source.appearance_config.questionBottomBlocks ?? []).map((block) => block.id.startsWith("default-button-") ? { ...block, id: `default-button-${id}` } : block);
    const optionIdMap = new Map<string, string>();
    const clonedOptions = source.options.map((option, position) => {
      const nextOptionId = crypto.randomUUID();
      optionIdMap.set(option.id, nextOptionId);
      return { ...structuredClone(option), id: nextOptionId, question_id: id, position };
    });
    const remappedVariableOutputs = remapAnswerVariableOutputs(source.appearance_config.answerVariableOutputs, optionIdMap);
    const appearanceConfig = {
      ...structuredClone(source.appearance_config),
      ...(extraTexts ? { extraTexts } : {}),
      ...(extraImages ? { extraImages } : {}),
      ...(source.appearance_config.contentOrder ? { contentOrder: remapContentOrder(source.appearance_config.contentOrder, { text: textIds, "extra-image": imageIds }) } : {}),
      ...(source.appearance_config.flowPosition ? { flowPosition: { x: source.appearance_config.flowPosition.x + 32, y: source.appearance_config.flowPosition.y + 32 } } : {}),
      ...(remappedVariableOutputs ? { answerVariableOutputs: remappedVariableOutputs } : {}),
      canvasBlocks,
      questionBottomBlocks,
    };
    const duplicate: QuizQuestion = {
      ...structuredClone(source),
      id,
      position: sourceIndex + 1,
      title: `${source.title || "Pergunta"} (cópia)`,
      appearance_config: appearanceConfig,
      validation_config: structuredClone(source.validation_config),
      behavior_config: structuredClone(source.behavior_config),
      options: clonedOptions,
    };
    setQuestions((current) => [...current.slice(0, sourceIndex + 1), duplicate, ...current.slice(sourceIndex + 1)].map((question, position) => ({ ...question, position })));
    setBlocksByStep((current) => ({ ...current, [id]: canvasBlocks }));
    setBottomBlocksByStep((current) => ({ ...current, [id]: questionBottomBlocks }));
    setActiveStep(id);
    setSelectedId(null);
    setSaveState("dirty");
  }

  function addBreakdown() {
    const selectedBreakdown = activeBreakdown;
    const afterQuestionId = activeStep === "welcome"
      ? null
      : selectedBreakdown
        ? selectedBreakdown.afterQuestionId
        : activeQuestion?.id ?? questions.at(-1)?.id ?? null;
    const screen: QuizBreakdownScreen = {
      id: crypto.randomUUID(),
      title: "",
      description: "",
      imageUrl: null,
      buttonText: "Continuar",
      buttonPosition: "after_content",
      hideContentCard: fullBleed,
      afterQuestionId,
    };
    setSettings((current) => ({ ...current, breakdowns: [...current.breakdowns, screen] }));
    setBlocksByStep((current) => ({ ...current, [`breakdown:${screen.id}`]: [] }));
    setBottomBlocksByStep((current) => ({ ...current, [`breakdown:${screen.id}`]: [createStepButton(`default-button-${screen.id}`, screen.buttonText)] }));
    setActiveStep(`breakdown:${screen.id}`);
    setSelectedId(null);
    setSaveState("dirty");
  }

  function addSelectedFrame() {
    if (questionType === "breaking_down") addBreakdown();
    else addQuestion();
  }

  function duplicateBreakdown(breakdownId: string) {
    const sourceIndex = settings.breakdowns.findIndex((screen) => screen.id === breakdownId);
    const source = settings.breakdowns[sourceIndex];
    if (!source) return;
    const id = crypto.randomUUID();
    const textIds = new Map<string, string>();
    const imageIds = new Map<string, string>();
    const columnIds = new Map<string, string>();
    const extraTexts = source.extraTexts?.map((item) => {
      const nextId = crypto.randomUUID();
      textIds.set(item.id, nextId);
      return { ...structuredClone(item), id: nextId };
    });
    const extraImages = source.extraImages?.map((item) => {
      const nextId = crypto.randomUUID();
      imageIds.set(item.id, nextId);
      return { ...item, id: nextId };
    });
    const columnBlocks = source.columnBlocks?.map((block) => {
      const nextId = crypto.randomUUID();
      columnIds.set(block.id, nextId);
      return { ...structuredClone(block), id: nextId, items: block.items.map((item) => ({ ...item, id: crypto.randomUUID() })) };
    });
    const canvasBlocks = cloneCanvasBlocks(blocksByStep[`breakdown:${breakdownId}`] ?? source.canvasBlocks ?? []).map((block) => block.id.startsWith("default-button-") ? { ...block, id: `default-button-${id}` } : block);
    const canvasBottomBlocks = cloneCanvasBlocks(bottomBlocksByStep[`breakdown:${breakdownId}`] ?? source.canvasBottomBlocks ?? []).map((block) => block.id.startsWith("default-button-") ? { ...block, id: `default-button-${id}` } : block);
    const duplicate: QuizBreakdownScreen = {
      ...structuredClone(source),
      id,
      title: removeBreakdownCopySuffix(source.title),
      titleHtml: source.titleHtml ? removeBreakdownCopySuffix(source.titleHtml) || undefined : undefined,
      ...(extraTexts ? { extraTexts } : {}),
      ...(extraImages ? { extraImages } : {}),
      ...(columnBlocks ? { columnBlocks } : {}),
      ...(source.contentOrder ? { contentOrder: remapContentOrder(source.contentOrder, { text: textIds, "extra-image": imageIds, columns: columnIds }) } : {}),
      ...(source.flowPosition ? { flowPosition: { x: source.flowPosition.x + 32, y: source.flowPosition.y + 32 } } : {}),
      canvasBlocks,
      canvasBottomBlocks,
    };
    setSettings((current) => ({ ...current, breakdowns: [...current.breakdowns.slice(0, sourceIndex + 1), duplicate, ...current.breakdowns.slice(sourceIndex + 1)] }));
    setBlocksByStep((current) => ({ ...current, [`breakdown:${id}`]: canvasBlocks }));
    setBottomBlocksByStep((current) => ({ ...current, [`breakdown:${id}`]: canvasBottomBlocks }));
    setActiveStep(`breakdown:${id}`);
    setSelectedId(null);
    setSaveState("dirty");
  }

  function updateActiveBreakdown(patch: Partial<QuizBreakdownScreen>) {
    if (!activeBreakdown) return;
    setSettings((current) => ({
      ...current,
      breakdowns: current.breakdowns.map((screen) => screen.id === activeBreakdown.id ? { ...screen, ...patch } : screen),
    }));
    if (patch.buttonText !== undefined) updateDefaultButton(`breakdown:${activeBreakdown.id}`, { content: patch.buttonText });
    if (patch.buttonPosition !== undefined) updateDefaultButton(`breakdown:${activeBreakdown.id}`, { zone: patch.buttonPosition === "before_content" ? "above" : "below" });
    setSaveState("dirty");
  }

  function removeActiveBreakdown() {
    if (!activeBreakdown) return;
    removeBreakdown(activeBreakdown.id);
  }

  function removeBreakdown(breakdownId: string) {
    const removed = settings.breakdowns.find((screen) => screen.id === breakdownId);
    setSettings((current) => ({ ...current, breakdowns: current.breakdowns.filter((screen) => screen.id !== breakdownId) }));
    setBlocksByStep((current) => { const next = { ...current }; delete next[`breakdown:${breakdownId}`]; return next; });
    if (activeStep === `breakdown:${breakdownId}`) setActiveStep(removed?.afterQuestionId ?? "welcome");
    setSelectedId(null);
    setSaveState("dirty");
  }

  function setFullBleedMode(enabled: boolean) {
    setFullBleed(enabled);
    setSettings((current) => ({
      ...current,
      welcome: { ...current.welcome, hideContentCard: enabled },
      ending: { ...current.ending, hideContentCard: enabled },
      report: { ...current.report, hideContentCard: enabled },
      breakdowns: current.breakdowns.map((screen) => ({ ...screen, hideContentCard: enabled })),
    }));
    setQuestions((current) => current.map((question) => ({ ...question, appearance_config: { ...question.appearance_config, hideContentCard: enabled } })));
    if (theme.autoTextContrast) {
      setTheme((current) => ({ ...current, ...getAutoContrastColors(enabled ? current.backgroundColor : current.surfaceColor) }));
    }
    setSaveState("dirty");
  }

  function setBackgroundColor(color: string) {
    setTheme((current) => ({
      ...current,
      backgroundColor: color,
      ...(current.autoTextContrast ? getAutoContrastColors(fullBleed ? color : current.surfaceColor) : {}),
    }));
    setSaveState("dirty");
  }

  function setButtonColor(color: string) {
    setTheme((current) => ({ ...current, buttonColor: color, buttonTextColor: getAutoContrastColors(color).textColor, autoTextContrast: false }));
    setSaveState("dirty");
  }

  function setAutoTextContrast(enabled: boolean) {
    setTheme((current) => ({
      ...current,
      autoTextContrast: enabled,
      ...(enabled ? getAutoContrastColors(fullBleed ? current.backgroundColor : current.surfaceColor) : {}),
    }));
    setSaveState("dirty");
  }

  function updateActiveQuestion(updater: (question: QuizQuestion) => QuizQuestion) {
    if (!activeQuestion) return;
    const updated = updater(activeQuestion);
    setQuestions((current) => current.map((question) => question.id === activeQuestion.id ? updated : question));
    if (updated.appearance_config.buttonText !== activeQuestion.appearance_config.buttonText && updated.appearance_config.buttonText !== undefined) updateDefaultButton(activeQuestion.id, { content: updated.appearance_config.buttonText });
    if (updated.appearance_config.buttonPosition !== activeQuestion.appearance_config.buttonPosition && updated.appearance_config.buttonPosition !== undefined) updateDefaultButton(activeQuestion.id, { zone: updated.appearance_config.buttonPosition === "before_question" ? "above" : "below" });
    setSaveState("dirty");
  }

  function removeActiveQuestion() {
    if (!activeQuestion) return;
    removeQuestion(activeQuestion.id);
  }

  function removeActiveQuestionOption(optionId: string) {
    updateActiveQuestion((question) => removeQuestionOption(question, optionId));
  }

  function renderRemoveOptionButton(optionId: string, index: number, className: string) {
    return (
      <button
        type="button"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.stopPropagation();
          removeActiveQuestionOption(optionId);
        }}
        aria-label={`Remover alternativa ${index + 1}`}
        title="Remover alternativa"
        className={className}
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    );
  }

  function removeQuestion(questionId: string) {
    const index = questions.findIndex((question) => question.id === questionId);
    const fallbackQuestionId = questions[index - 1]?.id ?? null;
    setQuestions((current) => current.filter((question) => question.id !== questionId));
    setBlocksByStep((current) => { const next = { ...current }; delete next[questionId]; return next; });
    setBottomBlocksByStep((current) => { const next = { ...current }; delete next[questionId]; return next; });
    setSettings((current) => ({ ...current, breakdowns: current.breakdowns.map((screen) => screen.afterQuestionId === questionId ? { ...screen, afterQuestionId: fallbackQuestionId } : screen) }));
    if (activeStep === questionId) setActiveStep("welcome");
    setSelectedId(null);
    setSaveState("dirty");
  }

  function reorderFlowItems(index: number, targetIndex: number) {
    if (targetIndex < 0 || targetIndex >= flowItems.length) return;
    const reordered = arrayMove(flowItems, index, targetIndex);
    const orderedQuestions = reordered.filter((entry): entry is { kind: "question"; item: QuizQuestion } => entry.kind === "question").map((entry, position) => ({ ...entry.item, position }));
    const anchorByBreakdownId = new Map<string, string | null>();
    let previousQuestionId: string | null = null;
    for (const entry of reordered) {
      if (entry.kind === "question") previousQuestionId = entry.item.id;
      else anchorByBreakdownId.set(entry.item.id, previousQuestionId);
    }
    setQuestions(orderedQuestions);
    const orderedBreakdowns = reordered.filter((entry): entry is { kind: "breakdown"; item: QuizBreakdownScreen } => entry.kind === "breakdown").map(({ item }) => ({ ...item, afterQuestionId: anchorByBreakdownId.get(item.id) ?? null }));
    setSettings((current) => ({ ...current, breakdowns: orderedBreakdowns }));
    setSaveState("dirty");
  }

  function moveFlowItem(index: number, direction: -1 | 1) {
    reorderFlowItems(index, index + direction);
  }

  async function openPreview() {
    const preview = window.open("about:blank", "_blank");
    if (!preview) return;
    if (await save()) preview.location.href = `/q/${initialQuiz.slug}?preview=1`;
    else preview.close();
  }

  async function publishChanges() {
    if (!(await save())) return;
    setPublishing(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/quizzes/${initialQuiz.id}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "publish" }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Não foi possível atualizar a publicação.");
      setQuizStatus("published");
      setMessage(`Publicação atualizada. Link: /q/${result.slug ?? initialQuiz.slug}`);
    } catch (error) {
      setSaveState("error");
      setMessage(error instanceof Error ? error.message : "Falha ao atualizar a publicação.");
    } finally {
      setPublishing(false);
    }
  }

  function renderFlowItem(entry: (typeof flowItems)[number], index: number) {
    const itemId = `flow:${entry.kind}:${entry.item.id}`;
    return <SortableFlowItem key={itemId} id={itemId}>{entry.kind === "question" ? <div className={`flex items-center gap-1 rounded-lg ${activeStep === entry.item.id ? "bg-sky-50 ring-1 ring-sky-200" : "hover:bg-slate-50"}`}><button type="button" onClick={() => { setActiveStep(entry.item.id); setSelectedId(null); }} className={`min-w-0 flex-1 truncate px-3 py-2.5 text-left text-xs ${activeStep === entry.item.id ? "text-sky-800" : "text-slate-600"}`}><span className="mr-2 text-slate-400">{String(questions.findIndex((question) => question.id === entry.item.id) + 1).padStart(2, "0")}</span>{entry.item.title || "Pergunta sem título"}</button><div className="flex shrink-0 pr-1"><button type="button" disabled={index === 0} onClick={() => moveFlowItem(index, -1)} aria-label="Mover pergunta para cima" className="h-8 w-7 rounded text-slate-500 hover:bg-white disabled:opacity-30">↑</button><button type="button" disabled={index === flowItems.length - 1} onClick={() => moveFlowItem(index, 1)} aria-label="Mover pergunta para baixo" className="h-8 w-7 rounded text-slate-500 hover:bg-white disabled:opacity-30">↓</button><button type="button" onClick={() => duplicateQuestion(entry.item.id)} aria-label="Duplicar pergunta" title="Duplicar pergunta" className="flex h-8 w-7 items-center justify-center rounded text-slate-500 hover:bg-sky-50 hover:text-sky-700"><Copy className="h-3.5 w-3.5" /></button><button type="button" onClick={() => removeQuestion(entry.item.id)} aria-label="Excluir pergunta" title="Excluir pergunta" className="flex h-8 w-7 items-center justify-center rounded text-slate-500 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button></div></div> : <div className={`flex items-center gap-1 rounded-lg ${activeStep === `breakdown:${entry.item.id}` ? "bg-violet-50 ring-1 ring-violet-200" : "hover:bg-violet-50"}`}><button type="button" onClick={() => { setActiveStep(`breakdown:${entry.item.id}`); setSelectedId(null); }} className={`min-w-0 flex-1 truncate px-3 py-2.5 text-left text-xs ${activeStep === `breakdown:${entry.item.id}` ? "text-violet-800" : "text-violet-700"}`}>✦ {entry.item.title || "Breaking Down"}</button><div className="flex shrink-0 pr-1"><button type="button" disabled={index === 0} onClick={() => moveFlowItem(index, -1)} aria-label="Mover Breaking Down para cima" className="h-8 w-7 rounded text-slate-500 hover:bg-white disabled:opacity-30">↑</button><button type="button" disabled={index === flowItems.length - 1} onClick={() => moveFlowItem(index, 1)} aria-label="Mover Breaking Down para baixo" className="h-8 w-7 rounded text-slate-500 hover:bg-white disabled:opacity-30">↓</button><button type="button" onClick={() => duplicateBreakdown(entry.item.id)} aria-label="Duplicar Breaking Down" title="Duplicar Breaking Down" className="flex h-8 w-7 items-center justify-center rounded text-slate-500 hover:bg-violet-100 hover:text-violet-800"><Copy className="h-3.5 w-3.5" /></button><button type="button" onClick={() => removeBreakdown(entry.item.id)} aria-label="Excluir tela Breaking Down" title="Excluir tela Breaking Down" className="flex h-8 w-7 items-center justify-center rounded text-slate-500 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-3.5 w-3.5" /></button></div></div>}</SortableFlowItem>;
  }

  function renderBlock(block: QuizCanvasBlock, zone: "above" | "below") {
    return <SortableCanvasBlock key={block.id} block={block} selected={block.id === selectedId} onSelect={() => { setSelectedId(block.id); setSelectedZone(zone); }} onDuplicate={duplicateSelected} onRemove={removeSelected}>
      {block.type === "title" && (block.contentHtml ? <div style={{ color: theme.textColor }} className="text-center text-2xl font-bold leading-tight" dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(block.contentHtml) }} /> : <h2 style={{ color: theme.textColor }} className="whitespace-pre-wrap text-center text-2xl font-bold leading-tight">{block.content || "Seu título"}</h2>)}
      {block.type === "text" && (block.contentHtml ? <div style={{ color: theme.mutedTextColor }} className="text-center text-sm leading-6" dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(block.contentHtml) }} /> : <p style={{ color: theme.mutedTextColor }} className="whitespace-pre-wrap text-center text-sm leading-6">{block.content || "Seu texto"}</p>)}
      {block.type === "image" && (block.imageUrl ? <QuizMedia url={block.imageUrl} alt={block.content || "Imagem do quiz"} className={`mx-auto w-full rounded-xl object-cover ${block.imageMinimized ? "max-h-28" : "max-h-64"}`} /> : <div className="flex h-40 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-sm text-slate-500"><ImageIcon className="mr-2 h-4 w-4" />Adicione o endereço da imagem</div>)}
      {block.type === "video" && (block.content ? <QuizMedia url={block.content} alt="Vídeo do quiz" className="mx-auto aspect-video w-full rounded-xl bg-black object-contain" /> : <div className="flex aspect-video items-center justify-center rounded-xl bg-slate-900 text-sm text-white"><Video className="mr-2 h-4 w-4" />Adicione o endereço do vídeo</div>)}
      {block.type === "audio" && (block.content ? <audio controls src={block.content} className="w-full" /> : <div className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">Adicione o endereço do áudio</div>)}
      {block.type === "button" && <div style={{ backgroundColor: block.buttonColor ?? theme.buttonColor, color: block.buttonTextColor ?? theme.buttonTextColor }} className={`flex items-center justify-center gap-2 rounded-xl ${block.buttonWidth === "full" ? "w-full" : block.buttonWidth === "wide" ? "w-3/4" : "w-fit"} ${block.buttonSize === "small" ? "min-h-9 px-3 py-2 text-xs" : block.buttonSize === "large" ? "min-h-14 px-7 py-4 text-base" : "min-h-12 px-5 py-3 text-sm"} font-semibold ${block.buttonAlign === "left" ? "mr-auto" : block.buttonAlign === "right" ? "ml-auto" : "mx-auto"}`}>{block.buttonEmoji && <span aria-hidden="true">{block.buttonEmoji}</span>}{block.contentHtml ? <span dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(block.contentHtml) }} /> : block.content || "Saiba mais"}{block.buttonAction === "continue" && <ArrowRight className="h-4 w-4" />}</div>}
      {block.type === "table" && <div className="overflow-x-auto"><table className="w-full border-collapse text-left text-xs"><thead><tr>{(block.tableHeaders ?? []).map((cell, index) => <th key={index} className="border border-slate-200 bg-slate-50 px-3 py-2 font-semibold">{block.tableHeadersHtml?.[index] ? <span dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(block.tableHeadersHtml[index]) }} /> : cell}</th>)}</tr></thead><tbody>{(block.tableRows ?? []).map((row, rowIndex) => <tr key={rowIndex}>{row.map((cell, columnIndex) => <td key={columnIndex} className="border border-slate-200 px-3 py-2">{block.tableRowsHtml?.[rowIndex]?.[columnIndex] ? <span dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(block.tableRowsHtml[rowIndex][columnIndex]) }} /> : cell}</td>)}</tr>)}</tbody></table></div>}
      {block.type === "columns" && <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${block.columnsLayout?.columns ?? 2}, minmax(0, 1fr))` }}>{(block.columnsLayout?.items ?? []).map((item) => <ColumnMediaDropTarget key={item.id} blockId={block.id} itemId={item.id}><div className="min-w-0 rounded-xl border border-slate-200 p-3">{item.type === "image" ? item.imageUrl ? <QuizMedia url={item.imageUrl} alt={item.text || "Imagem da coluna"} className="h-32 w-full rounded-lg object-cover" /> : <div className="flex h-32 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-400">Arraste uma imagem para cá</div> : item.type === "video" ? item.imageUrl ? <QuizMedia url={item.imageUrl} alt="Vídeo da coluna" className="aspect-video w-full rounded-lg bg-black object-contain" /> : <div className="flex aspect-video items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-900 text-xs text-white">Arraste um vídeo para cá</div> : item.html ? <div style={{ color: theme.mutedTextColor }} className="text-sm leading-6" dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(item.html) }} /> : <p style={{ color: theme.mutedTextColor }} className="whitespace-pre-wrap text-sm leading-6">{item.text}</p>}</div></ColumnMediaDropTarget>)}</div>}
      {block.type === "alert" && <div className="flex min-w-0 items-start gap-3 rounded-xl border border-black/10 px-4 py-3 text-left text-sm" style={{ backgroundColor: block.alertBackgroundColor ?? "#fffbeb", color: getAutoContrastColors(block.alertBackgroundColor ?? "#fffbeb").textColor }}><QuizAlertIcon icon={block.alertIcon} color={block.alertIconColor ?? getAutoContrastColors(block.alertBackgroundColor ?? "#fffbeb").textColor} className="mt-0.5 h-5 w-5 shrink-0" /><div className="min-w-0 flex-1">{block.contentHtml ? <span dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(block.contentHtml) }} /> : block.content}</div></div>}
      {block.type === "arguments" && <ul className="space-y-2 text-left text-sm">{block.contentHtml ? <li className="rounded-xl border p-3" style={{ borderColor: block.argumentColor ?? theme.borderColor, color: block.argumentColor ?? theme.mutedTextColor }}><span className="mr-2 font-bold">{block.argumentSymbol === "star" ? "★" : block.argumentSymbol === "arrow" ? "→" : block.argumentSymbol === "plus" ? "+" : "✓"}</span><span dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(block.contentHtml) }} /></li> : block.content.split("\n").filter(Boolean).map((line, index) => <li key={index} className="rounded-xl border p-3" style={{ borderColor: block.argumentColor ?? theme.borderColor, color: block.argumentColor ?? theme.mutedTextColor }}><span className="mr-2 font-bold">{block.argumentSymbol === "star" ? "★" : block.argumentSymbol === "arrow" ? "→" : block.argumentSymbol === "plus" ? "+" : "✓"}</span>{line}</li>)}</ul>}
      {block.type === "testimonial" && <blockquote className="rounded-2xl bg-slate-50 p-5 text-left text-sm italic text-slate-700">{block.contentHtml ? <span dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(block.contentHtml) }} /> : block.content}</blockquote>}
      {block.type === "faq" && <details className="rounded-xl border border-slate-200 bg-white text-left text-sm"><summary className="cursor-pointer p-4 font-semibold text-slate-900">{block.content.split("\n")[0] || "Pergunta frequente"}</summary><div className="border-t border-slate-200 px-4 py-3 leading-6 text-slate-600">{block.content.split("\n").slice(1).join("\n") || (block.contentHtml ? <span dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(block.contentHtml) }} /> : null)}</div></details>}
      {block.type === "offer" && <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center"><p className="text-xs font-bold uppercase tracking-widest text-emerald-700">Oferta especial</p><p className="mt-2 text-lg font-semibold text-slate-800">{block.content}</p>{(block.offerMode ?? "cash") !== "installments" && <div className="mt-3 flex items-baseline justify-center gap-3"><span className="text-3xl font-bold text-emerald-800">{block.offerPrice || "Configure o preço à vista"}</span>{block.offerPreviousPrice && <span className="text-sm text-slate-500 line-through">{block.offerPreviousPrice}</span>}</div>}{(block.offerMode === "installments" || block.offerMode === "both") && <p className="mt-3 text-xl font-bold text-emerald-800">{block.offerInstallmentCount ?? 12}x de {block.offerInstallmentPrice || "R$ 0,00"}</p>}</div>}
      {block.type === "benefits" && <ul className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 text-left">{block.content.split("\n").filter(Boolean).map((item, index) => <li key={index} className="flex items-center gap-3 text-sm text-slate-700"><BenefitIcon icon={block.benefitIcon} color={block.benefitColor ?? theme.buttonColor} />{item}</li>)}</ul>}
      {block.type === "contact" && <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center"><p className="font-semibold text-slate-800">{block.content}</p><div className="mt-3 inline-flex rounded-xl px-5 py-3 text-sm font-semibold text-white" style={{ backgroundColor: theme.buttonColor }}>Entrar em contato</div><p className="mt-2 text-xs text-slate-500">{block.contactValue || "Configure o contato"}</p></div>}
      {block.type === "logo" && <div className="flex min-h-20 flex-col items-center justify-center gap-2">{block.imageUrl ? <QuizMedia url={block.imageUrl} alt={block.content || "Selo ou logotipo"} className="max-h-24 max-w-full object-contain" /> : <div className="flex h-20 w-full items-center justify-center rounded-xl border border-dashed border-slate-300 text-sm text-slate-500"><BadgeCheck className="mr-2 h-5 w-5" />Adicione o selo ou logotipo</div>}{block.content && <p className="text-xs text-slate-500">{block.content}</p>}</div>}
      {block.type === "guarantee" && <div className="flex items-center gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-left"><BadgeCheck className="h-10 w-10 shrink-0 text-amber-600" /><div><p className="font-bold text-slate-800">{block.content}</p><p className="mt-1 text-sm text-slate-600">{block.guaranteeDays ?? 7} dias de garantia</p></div></div>}
      {block.type === "countdown" && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-center"><p className="text-sm font-semibold text-slate-700">{block.content}</p><p className="mt-2 font-mono text-3xl font-bold tabular-nums text-rose-700">{String(Math.floor((block.countdownSeconds ?? 600) / 60)).padStart(2, "0")}:{String((block.countdownSeconds ?? 600) % 60).padStart(2, "0")}</p></div>}
      {block.type === "divider" && <hr className="border-slate-200" style={{ marginBlock: `${block.dividerSpacing ?? 24}px` }} />}
      {block.type === "loading" && <BreakdownLoadingIndicator color={block.loadingColor ?? theme.buttonColor} progress={0} style={block.loadingIndicatorStyle} width={block.loadingWidth} barHeight={block.loadingBarHeight} trackColor={block.loadingTrackColor} showGraphic={block.loadingShowGraphic} percentagePosition={block.loadingPercentagePosition} showLabel={block.loadingShowLabel} message={block.content} />}
    </SortableCanvasBlock>;
  }

  return (
    <main style={{ backgroundColor: theme.backgroundColor }} onClickCapture={(event) => {
      if (!settingsPanelOpen) return;
      const target = event.target;
      if (target instanceof Element && (target.closest("[data-quiz-settings-panel]") || target.closest("[data-quiz-settings-trigger]"))) return;
      setSettingsPanelOpen(false);
    }} className="flex min-h-screen flex-col text-slate-900 lg:h-[calc(100dvh-68px)] lg:min-h-0 lg:overflow-hidden">
      <header className="z-20 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/dashboard" aria-label="Voltar ao painel" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"><ArrowLeft className="h-5 w-5" /></Link>
          <div className="min-w-0"><p className="truncate text-sm font-semibold">{initialQuiz.title}</p><p className="text-xs text-slate-500">Editor visual · {activeStep === "welcome" ? "Abertura" : `Pergunta ${questions.findIndex((question) => question.id === activeStep) + 1}`}</p></div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`hidden items-center gap-1.5 text-xs sm:inline-flex ${saveState === "error" ? "text-rose-600" : "text-slate-500"}`} aria-live="polite">
            {saveState === "saving" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : saveState === "saved" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : null}
            {saveState === "saving" ? "Salvando" : saveState === "saved" ? "Salvo" : saveState === "error" ? "Erro ao salvar" : "Alterações não salvas"}
          </span>
          <Link href={`/quizzes/${initialQuiz.id}/edit`} className="inline-flex min-h-10 items-center rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">Editar perguntas</Link>
          <button type="button" onClick={() => void openPreview()} className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"><Eye className="h-4 w-4" />Prévia</button>
          <button type="button" onClick={() => void save()} disabled={saveState === "saving"} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 disabled:opacity-50"><Save className="h-4 w-4" />Salvar</button>
          <button type="button" onClick={() => void publishChanges()} disabled={publishing || saveState === "saving"} className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50"><Globe className="h-4 w-4" />{publishing ? "Publicando..." : quizStatus === "published" ? "Atualizar publicação" : "Publicar"}</button>
        </div>
      </header>

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <div className="grid flex-1 grid-cols-1 lg:min-h-0 lg:overflow-hidden lg:grid-cols-[250px_minmax(0,1fr)_300px]">
        <aside className="border-b border-slate-200 bg-white p-4 lg:min-h-0 lg:overflow-y-auto lg:border-b-0 lg:border-r lg:p-5">
          <div className="mb-4"><h1 className="text-sm font-bold">Elementos</h1><p className="mt-1 text-xs leading-5 text-slate-500">Arraste para a página ou selecione para adicionar.</p></div>
            <div aria-label="Elementos do quiz" className="grid max-h-[324px] grid-cols-1 gap-2 overflow-y-auto pr-1">
              {PALETTE.map((item) => <PaletteItem key={item.type} item={item} onAdd={addBlock} />)}
            </div>
            <section className="mt-6">
              <div className="mb-2 flex items-center justify-between"><h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">Quadros</h2><span className="text-xs text-slate-400">{questions.length + settings.breakdowns.length + 1}</span></div>
              <div className="space-y-1 pr-1" aria-label="Lista de quadros">
                <button type="button" onClick={() => { setActiveStep("welcome"); setSelectedId(null); }} className={`w-full rounded-lg px-3 py-2.5 text-left text-xs font-medium ${activeStep === "welcome" ? "bg-sky-50 text-sky-800 ring-1 ring-sky-200" : "text-slate-600 hover:bg-slate-50"}`}>Abertura</button>
                <SortableContext items={flowItems.map((entry) => `flow:${entry.kind}:${entry.item.id}`)} strategy={verticalListSortingStrategy}>
                  {flowItems.map(renderFlowItem)}
                </SortableContext>
              </div>
              <label className="mt-3 block text-xs font-medium text-slate-600">Tipo de quadro<select value={questionType} onChange={(event) => setQuestionType(event.target.value as QuestionType | "breaking_down")} className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs outline-none focus:border-sky-500"><option value="breaking_down">Breaking Down</option>{(["single_choice", "multiple_choice", "image_choice", "image_question", "short_text", "long_text", "name", "email", "phone", "number", "date", "rating"] as QuestionType[]).map((type) => <option key={type} value={type}>{QUESTION_TYPE_META[type].label}</option>)}</select></label>
              <button type="button" onClick={addSelectedFrame} className="mt-2 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-black"><Plus className="h-4 w-4" />Novo quadro</button>
              <button type="button" data-quiz-settings-trigger onClick={() => { setSettingsPanelOpen((open) => !open); setSelectedId(null); }} className={`mt-2 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border px-3 text-xs font-semibold ${settingsPanelOpen ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}><SlidersHorizontal className="h-4 w-4" />Configuração &amp; comportamento</button>
            </section>
            <section className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-semibold text-slate-800">Sua página</p>
              <p className="mt-1 text-xs text-slate-500">{activeStep === "welcome" ? "Tela de abertura" : activeBreakdown ? "Tela Breaking Down" : `Quadro ${questions.findIndex((question) => question.id === activeStep) + 1}`}</p>
              <p className="mt-3 text-xs text-slate-500">{blocks.length} {blocks.length === 1 ? "bloco" : "blocos"} · botão de início incluído</p>
            </section>

        </aside>
            <section ref={previewScrollRef} onScroll={(event) => updatePreviewViewport(event.currentTarget)} className="preview-scrollbar-hidden min-w-0 overflow-x-auto p-4 overscroll-contain sm:p-7 lg:h-full lg:min-h-0 lg:max-h-full lg:overflow-y-auto lg:p-8">
              <div className="mx-auto mb-3 flex max-w-[520px] items-center justify-between text-xs text-slate-500"><span>Prévia da página</span><span>Mobile · 390 px</span></div>
              <div className="mx-auto max-w-[520px]" style={{ zoom: previewZoom }}>
                <DropCanvas backgroundColor={theme.surfaceColor} fullBleed={fullBleed}>
                  <SortableContext items={[...blocks.map((block) => block.id), ...(activeQuestion ? ["visual-question-anchor"] : []), ...bottomBlocks.map((block) => block.id)]} strategy={verticalListSortingStrategy}>
                    <div className="space-y-2">
                      {activeStep === "welcome" && !blocks.some((block) => block.type === "button") && settings.welcome.buttonPosition === "before_content" && <div style={{ backgroundColor: theme.buttonColor, color: theme.buttonTextColor }} className="mx-auto w-fit rounded-xl px-5 py-3 text-sm font-semibold">{settings.welcome.buttonText || "Começar agora"}</div>}
                      {blocks.map((block) => renderBlock(block, "above"))}
                      {blocks.length === 0 && !activeBreakdown && <div className="flex min-h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 text-center text-sm text-slate-500"><PanelsTopLeft className="mb-3 h-7 w-7 text-slate-400" />Arraste seu primeiro bloco para cá</div>}
                      {activeQuestion?.appearance_config.buttonPosition === "before_question" && !blocks.some((block) => block.type === "button") && !bottomBlocks.some((block) => block.type === "button") && <div style={{ backgroundColor: activeQuestion.appearance_config.buttonColor ?? theme.buttonColor, color: activeQuestion.appearance_config.buttonTextColor ?? theme.buttonTextColor }} className={`ml-auto flex items-center justify-center rounded-xl font-semibold ${activeQuestion.appearance_config.buttonWidth === "full" ? "w-full" : activeQuestion.appearance_config.buttonWidth === "wide" ? "w-3/4" : "w-fit"} ${activeQuestion.appearance_config.buttonSize === "small" ? "min-h-9 px-4 py-2 text-xs" : activeQuestion.appearance_config.buttonSize === "large" ? "min-h-14 px-7 py-4 text-base" : "min-h-12 px-6 py-3 text-sm"}`}>{activeQuestion.appearance_config.buttonText || "Continuar"}<ArrowRight className="ml-2 h-4 w-4" /></div>}
                      {activeQuestion && <QuestionAnchor onRectChange={(rect) => { questionAnchorRect.current = rect; }}><div style={{ backgroundColor: fullBleed ? "transparent" : theme.surfaceColor }} className={`mt-4 rounded-2xl p-5 text-left ${fullBleed ? "border-0 shadow-none" : "border border-slate-200 shadow-sm"}`}><p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-sky-700">Pergunta {questions.findIndex((question) => question.id === activeQuestion.id) + 1}</p>{activeQuestion.media_url && activeQuestion.appearance_config.hidePrimaryMedia !== true && <QuizMedia url={activeQuestion.media_url} alt={activeQuestion.title} className="mx-auto mt-3 max-h-56 w-full rounded-xl object-cover" />}{activeQuestion.appearance_config.titleHtml ? <h2 style={{ color: theme.textColor }} className="text-lg font-bold" dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(activeQuestion.appearance_config.titleHtml) }} /> : <h2 style={{ color: theme.textColor }} className="text-lg font-bold">{activeQuestion.title}</h2>}{activeQuestion.description && (activeQuestion.appearance_config.descriptionHtml ? <p style={{ color: theme.mutedTextColor }} className="mt-2 text-sm" dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(activeQuestion.appearance_config.descriptionHtml) }} /> : <p style={{ color: theme.mutedTextColor }} className="mt-2 text-sm">{activeQuestion.description}</p>)}{QUESTION_TYPE_META[activeQuestion.type].hasOptions ? (activeQuestion.type === "image_choice" ? <div className="mt-4 grid grid-cols-2 gap-2">{activeQuestion.options.map((option, index) => <div key={option.id} className="group relative overflow-hidden rounded-xl border border-slate-200 text-center">{activeQuestion.options.length > 1 && renderRemoveOptionButton(option.id, index, "absolute right-1.5 top-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white/95 text-slate-500 opacity-0 shadow-sm transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 focus:opacity-100")}{option.image_url ? <QuizMedia url={option.image_url} alt={option.label} className="h-28 w-full object-cover" /> : <div className="flex h-28 items-center justify-center bg-slate-50 text-xs text-slate-400">Imagem da opção</div>}<p style={{ color: theme.mutedTextColor }} className="p-2 text-xs font-medium">{option.labelHtml ? <span dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(option.labelHtml) }} /> : option.label}</p></div>)}</div> : activeQuestion.options.length > 0 ? <div className="mt-4 space-y-2">{activeQuestion.options.map((option, index) => <div key={option.id} style={{ color: theme.mutedTextColor }} className="group flex items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-2.5 text-sm">{activeQuestion.type === "multiple_choice" ? <span aria-hidden="true" className="h-5 w-5 shrink-0 rounded-[5px] border-2" style={{ borderColor: theme.mutedTextColor }} /> : <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-black/[0.06] text-xs font-bold" style={{ color: theme.textColor }}>{String.fromCharCode(65 + index)}</span>}<span className="min-w-0 flex-1">{option.labelHtml ? <span dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(option.labelHtml) }} /> : option.label}</span>{activeQuestion.options.length > 1 && renderRemoveOptionButton(option.id, index, "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100 focus:opacity-100")}</div>)}</div> : <div style={{ color: theme.mutedTextColor }} className="mt-4 rounded-xl border border-dashed border-slate-200 px-3 py-3 text-center text-xs">Adicione uma alternativa no painel ao lado</div>) : <div style={{ color: theme.mutedTextColor }} className="mt-4 rounded-xl border border-slate-200 px-3 py-3 text-sm">Campo de resposta do participante</div>}</div></QuestionAnchor>}
                      {!activeBreakdown && bottomBlocks.map((block) => renderBlock(block, "below"))}
                    </div>
                  </SortableContext>
                  {activeBreakdown && <div data-preview-breakdown-content className="mx-auto mt-3 max-w-md space-y-4 rounded-2xl p-5 text-center">{activeBreakdown.showLoadingIndicator && <BreakdownLoadingIndicator color={theme.buttonColor} progress={0} style={activeBreakdown.loadingIndicatorStyle} />}{activeBreakdown.imageUrl && <QuizMedia url={activeBreakdown.imageUrl} alt={activeBreakdown.title} className="mx-auto max-h-64 w-full rounded-xl object-cover" />}{activeBreakdown.title.trim() && (activeBreakdown.titleHtml ? <h2 style={{ color: theme.textColor }} className="text-2xl font-bold" dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(activeBreakdown.titleHtml) }} /> : <h2 style={{ color: theme.textColor }} className="text-2xl font-bold">{activeBreakdown.title}</h2>)}{activeBreakdown.description && (activeBreakdown.descriptionHtml ? <p style={{ color: theme.mutedTextColor }} className="whitespace-pre-wrap text-sm leading-6" dangerouslySetInnerHTML={{ __html: sanitizeQuestionTitleHtml(activeBreakdown.descriptionHtml) }} /> : <p style={{ color: theme.mutedTextColor }} className="whitespace-pre-wrap text-sm leading-6">{activeBreakdown.description}</p>)}</div>}
                  {activeBreakdown && <SortableContext items={bottomBlocks.map((block) => block.id)} strategy={verticalListSortingStrategy}>{bottomBlocks.map((block) => renderBlock(block, "below"))}</SortableContext>}
                  {!activeBreakdown && !blocks.some((block) => block.type === "button") && !bottomBlocks.some((block) => block.type === "button") && !(activeStep === "welcome" && settings.welcome.buttonPosition === "before_content") && !(activeQuestion?.appearance_config.buttonPosition === "before_question") && <div className="mt-6 border-t border-slate-100 pt-5 text-center">
                    {activeStep === "welcome" && settings.welcome.showQuestionCount && <p className="mb-4 text-xs text-slate-400">{questions.length} {questions.length === 1 ? "pergunta" : "perguntas"} · respostas salvas automaticamente</p>}
                    <div style={{ backgroundColor: activeQuestion?.appearance_config.buttonColor ?? theme.buttonColor, color: activeQuestion?.appearance_config.buttonTextColor ?? theme.buttonTextColor }} className={`mx-auto flex items-center justify-center rounded-xl font-semibold ${activeQuestion?.appearance_config.buttonWidth === "full" ? "w-full" : activeQuestion?.appearance_config.buttonWidth === "wide" ? "w-3/4" : "w-fit"} ${activeQuestion?.appearance_config.buttonSize === "small" ? "min-h-9 px-4 py-2 text-xs" : activeQuestion?.appearance_config.buttonSize === "large" ? "min-h-14 px-7 py-4 text-base" : "min-h-12 px-6 py-3 text-sm"}`}>{activeQuestion ? activeQuestion.appearance_config.buttonText || "Continuar" : settings.welcome.buttonText || "Começar agora"}<ArrowRight className="ml-2 h-4 w-4" /></div>
                  </div>}
                </DropCanvas>
              </div>
            </section>
              <div className="pointer-events-none fixed right-3 top-1/2 z-[90] max-h-[calc(100dvh-1rem)] -translate-y-1/2 overflow-y-auto lg:right-[312px]">
                <div className="pointer-events-auto"><div className="flex flex-col items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white/95 p-1.5 shadow-[0_8px_24px_-16px_rgba(15,23,42,0.45)] backdrop-blur">
                  <button type="button" aria-label="Diminuir zoom da prévia" title="Diminuir zoom" disabled={previewZoom <= 0.5} onClick={() => setPreviewZoom((value) => Math.max(0.5, Math.round((value - 0.1) * 10) / 10))} className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-35"><ZoomOut className="h-4 w-4" /></button>
                  <button type="button" aria-label="Restaurar zoom em 100%" title="Restaurar zoom" onClick={() => setPreviewZoom(1)} className="flex h-10 w-10 items-center justify-center rounded-xl px-0 text-[10px] font-bold tabular-nums text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500">{Math.round(previewZoom * 100)}%</button>
                  <button type="button" aria-label="Aumentar zoom da prévia" title="Aumentar zoom" disabled={previewZoom >= 1.5} onClick={() => setPreviewZoom((value) => Math.min(1.5, Math.round((value + 0.1) * 10) / 10))} className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 disabled:cursor-not-allowed disabled:opacity-35"><ZoomIn className="h-4 w-4" /></button>
                  <span className="my-0.5 h-px w-6 bg-slate-200" /><button type="button" aria-label="Abrir minimapa da prévia" aria-expanded={showPreviewMap} onClick={() => setShowPreviewMap((open) => !open)} title="Minimapa" className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${showPreviewMap ? "bg-sky-50 text-sky-800" : "text-slate-600 hover:bg-slate-100"}`}><MapIcon className="h-4 w-4" /></button>
                </div></div>
              </div>
              {showPreviewMap && <section aria-label="Minimapa da prévia" className="pointer-events-auto fixed bottom-3 left-3 z-[100] max-h-[calc(100dvh-1.5rem)] w-[min(14rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border border-white/80 bg-white/95 p-3 shadow-[0_18px_55px_-20px_rgba(15,23,42,0.55)] backdrop-blur-xl lg:bottom-4 lg:left-auto lg:right-[360px]">
                <div className="mb-3 flex items-center justify-between gap-3"><div><h2 className="text-xs font-bold text-slate-800">Minimapa da página</h2><p className="mt-0.5 text-[11px] text-slate-500">Clique no mapa ou use as setas para navegar.</p></div><button type="button" onClick={() => setShowPreviewMap(false)} className="flex h-9 items-center rounded-lg px-2 text-xs font-semibold text-slate-500 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500">Fechar</button></div>
                <div ref={previewMapRef} role="slider" aria-label="Navegar pela prévia" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(previewViewport.top / Math.max(1, previewViewport.total - previewViewport.height) * 100)} tabIndex={0} onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); scrollPreviewFromMap(event); }} onPointerMove={(event) => { if (event.buttons === 1) scrollPreviewFromMap(event); }} onClick={scrollPreviewFromMap} onKeyDown={(event) => { if (event.key === "ArrowDown" || event.key === "ArrowRight") { event.preventDefault(); previewScrollRef.current?.scrollBy({ top: 140, behavior: "smooth" }); } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") { event.preventDefault(); previewScrollRef.current?.scrollBy({ top: -140, behavior: "smooth" }); } }} className="relative mx-auto flex h-32 max-w-[150px] cursor-pointer flex-col justify-around gap-1 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-2 shadow-inner focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500">
                  {previewMapItems.length === 0 ? <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white text-center text-[11px] text-slate-500">Sua página aparecerá aqui.</div> : previewMapItems.map((item) => <div key={item.kind + ":" + item.id} aria-hidden="true" className={"flex w-full items-center rounded-md border px-2 " + (item.kind === "question" ? "h-8 border-violet-200 bg-violet-50" : item.blockType === "image" || item.blockType === "video" ? "h-10 border-sky-200 bg-sky-50" : item.blockType === "text" || item.blockType === "arguments" ? "h-7 border-slate-200 bg-white" : "h-5 border-slate-200 bg-white")}><span className={"h-1.5 rounded-full " + (item.kind === "question" ? "w-2/3 bg-violet-300" : item.blockType === "image" || item.blockType === "video" ? "w-1/2 bg-sky-200" : "w-3/4 bg-slate-200")} /></div>)}
                  <div aria-hidden="true" className="pointer-events-none absolute inset-x-1 rounded-lg border-2 border-sky-500 bg-sky-400/10 shadow-[0_0_0_1px_rgba(255,255,255,0.8)]" style={{ top: previewViewportTopPercent + "%", height: previewViewportHeightPercent + "%" }} />
                </div>
                <div className="mt-3 flex items-center justify-between text-[10px] text-slate-500"><span>{previewMapItems.length} elementos nesta tela</span><span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm border border-sky-500 bg-sky-200" />Área visível</span></div>
              </section>}

          <aside className="border-t border-slate-200 bg-white p-4 lg:min-h-0 lg:overflow-y-auto lg:border-l lg:border-t-0 lg:p-5">
            {settingsPanelOpen ? <div data-quiz-settings-panel className="space-y-5">
              <div><h2 className="text-sm font-bold">Configuração &amp; comportamento</h2><p className="mt-1 text-xs text-slate-500">Preferências gerais deste quiz.</p></div>
              <section className="space-y-3 border-b border-slate-200 pb-5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Configuração quiz</h3>
                <label className="block text-xs font-semibold text-slate-700">Tempo para considerar abandono (minutos)<input type="number" min={1} max={1440} step={1} value={settings.inactivityTimeoutMinutes} onChange={(event) => { setSettings((current) => ({ ...current, inactivityTimeoutMinutes: Math.min(1440, Math.max(1, Number(event.target.value) || 30)) })); setSaveState("dirty"); }} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" /><span className="mt-1 block text-[11px] font-normal leading-4 text-slate-500">Define quantos minutos sem atividade devem passar para a sessão ser considerada abandonada.</span></label>
              </section>
              <section className="space-y-3 border-b border-slate-200 pb-5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">LGPD e Privacidade</h3>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs leading-5 text-slate-700"><input type="checkbox" checked={settings.privacy.requireConsent} onChange={(event) => { const requireConsent = event.target.checked; setSettings((current) => ({ ...current, privacy: { ...current.privacy, enabled: requireConsent || current.privacy.enabled, requireConsent } })); setSaveState("dirty"); }} className="mt-0.5 h-4 w-4 accent-sky-600" /><span>Exigir aceite explícito antes de iniciar</span></label>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs leading-5 text-slate-700"><input type="checkbox" checked={settings.allowBackNavigation} onChange={(event) => { setSettings((current) => ({ ...current, allowBackNavigation: event.target.checked })); setSaveState("dirty"); }} className="mt-0.5 h-4 w-4 accent-sky-600" /><span>Permitir voltar para perguntas anteriores</span></label>
              </section>
              <section className="space-y-3 border-b border-slate-200 pb-5">
                <div><h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Rastreamento</h3><p className="mt-1 text-sm font-semibold text-slate-700">Rastreamento de conversões</p><p className="mt-1 text-[11px] leading-4 text-slate-500">Configure os pixels deste quiz. Eles registram a visualização e, quando aplicável, a conclusão como lead. A prévia não envia eventos.</p></div>
                {!canUseTracking ? <div className="rounded-xl border border-violet-200 bg-violet-50 p-3 text-xs leading-5 text-violet-950"><p className="font-semibold">Rastreamento disponível nos planos pagos</p><a href="/planos" className="mt-2 inline-block font-semibold underline">Ver planos</a></div> : <>
                  <label className="block text-xs font-medium text-slate-700">ID do Pixel da Meta<input type="text" inputMode="numeric" value={settings.tracking.metaPixelId} onChange={(event) => { setSettings((current) => ({ ...current, tracking: { ...current.tracking, metaPixelId: event.target.value } })); setSaveState("dirty"); }} placeholder="Ex.: 123456789012345" className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" />{settings.tracking.metaPixelId && !normalizeMetaPixelId(settings.tracking.metaPixelId) && <span className="mt-1 block text-[11px] text-rose-600">Informe apenas o ID numérico do Pixel da Meta.</span>}</label>
                  <label className="block text-xs font-medium text-slate-700">ID de conversão do Google Ads<input type="text" value={settings.tracking.googleAdsConversionId} onChange={(event) => { setSettings((current) => ({ ...current, tracking: { ...current.tracking, googleAdsConversionId: event.target.value } })); setSaveState("dirty"); }} placeholder="Ex.: AW-123456789" className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" />{settings.tracking.googleAdsConversionId && !normalizeGoogleAdsConversionId(settings.tracking.googleAdsConversionId) && <span className="mt-1 block text-[11px] text-rose-600">Informe um ID válido no formato AW-123456789.</span>}</label>
                  <label className="block text-xs font-medium text-slate-700">Rótulo da conversão (opcional)<input type="text" value={settings.tracking.googleAdsConversionLabel} onChange={(event) => { setSettings((current) => ({ ...current, tracking: { ...current.tracking, googleAdsConversionLabel: event.target.value } })); setSaveState("dirty"); }} placeholder="Rótulo da ação de conversão" className="mt-1.5 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm" /><span className="mt-1 block text-[11px] leading-4 text-slate-500">Sem rótulo, o Google Ads não envia o evento de conversão.</span>{settings.tracking.googleAdsConversionLabel && !normalizeGoogleAdsConversionLabel(settings.tracking.googleAdsConversionLabel) && <span className="mt-1 block text-[11px] text-rose-600">O rótulo deve ter entre 1 e 256 caracteres.</span>}</label>
                </>}
              </section>
              <section className="space-y-3 pb-3"><h3 className="text-xs font-bold uppercase tracking-wide text-slate-500">Domínio</h3><QuizDomainSettings quizId={initialQuiz.id} canManage={canManageDomain} /></section>
              {message && <p className={`rounded-lg px-3 py-2 text-xs ${saveState === "error" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`} role="status">{message}</p>}
            </div> : <>
            {activeStep === "welcome" && <section className="mb-6 border-b border-slate-200 pb-5">
              <div className="flex items-center gap-2"><h2 className="text-sm font-bold">Fundo geral</h2><HelpTooltip text="As configurações de fundo, cor dos botões, contraste do texto e card branco feitas aqui valem para todos os quadros do quiz." /></div>
              <p className="mt-1 text-xs leading-5 text-slate-500">A cor aparece atrás de todos os quadros do quiz.</p>
              <label className="mt-3 flex min-h-10 items-center gap-3 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700">Cor de fundo<input aria-label="Cor de fundo geral do quiz" type="color" value={theme.backgroundColor} onChange={(event) => setBackgroundColor(event.target.value)} className="ml-auto h-8 w-12 cursor-pointer rounded border-0 bg-transparent p-0" /></label>
              <label className="mt-2 flex min-h-10 items-center gap-3 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700">Cor dos botões<input aria-label="Cor dos botões do quiz" type="color" value={theme.buttonColor} onChange={(event) => setButtonColor(event.target.value)} className="ml-auto h-8 w-12 cursor-pointer rounded border-0 bg-transparent p-0" /></label>
              <div className="mt-3 flex flex-wrap gap-2" aria-label="Cores de fundo sugeridas">{["#f8fafc", "#fff7ed", "#eff6ff", "#f5f3ff", "#ecfdf5", "#111827"].map((color) => <button key={color} type="button" onClick={() => setBackgroundColor(color)} aria-label={`Usar fundo ${color}`} title={color} className="h-7 w-7 rounded-full border border-slate-300 shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500" style={{ backgroundColor: color }} />)}</div>
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs leading-5 text-slate-700"><label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5"><input type="checkbox" checked={Boolean(theme.autoTextContrast)} onChange={(event) => setAutoTextContrast(event.target.checked)} className="mt-0.5 h-4 w-4 accent-sky-600" /><span className="font-semibold">Inverter cor do texto</span></label><HelpTooltip text="Texto claro em fundo escuro e texto escuro em fundo claro." /></div>
              <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs leading-5 text-slate-700"><label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5"><input type="checkbox" checked={fullBleed} onChange={(event) => setFullBleedMode(event.target.checked)} className="mt-0.5 h-4 w-4 accent-sky-600" /><span className="font-semibold">Retirar card branco</span></label><HelpTooltip text="O fundo passa também por trás dos elementos em todos os quadros." /></div>
            </section>}
            {activeStep === "welcome" && <section className="mb-6 space-y-3 border-b border-slate-200 pb-5">
              <h2 className="text-sm font-bold">Configurações do quiz</h2>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs leading-5 text-slate-700"><input type="checkbox" checked={settings.welcome.enabled} onChange={(event) => { setSettings((current) => ({ ...current, welcome: { ...current.welcome, enabled: event.target.checked } })); setSaveState("dirty"); }} className="mt-0.5 h-4 w-4 accent-sky-600" /><span><span className="block font-semibold">Exibir tela inicial antes das perguntas</span><span className="text-slate-500">Desative para começar direto na primeira pergunta.</span></span></label>
              <label className={`flex items-start gap-2.5 rounded-xl border border-slate-200 p-3 text-xs leading-5 text-slate-700 ${settings.welcome.enabled ? "cursor-pointer" : "cursor-not-allowed opacity-50"}`}><input type="checkbox" checked={settings.welcome.showQuestionCount} disabled={!settings.welcome.enabled} onChange={(event) => { setSettings((current) => ({ ...current, welcome: { ...current.welcome, showQuestionCount: event.target.checked } })); setSaveState("dirty"); }} className="mt-0.5 h-4 w-4 accent-sky-600" /><span>Mostrar quantidade de perguntas</span></label>
            </section>}
            {activeBreakdown && !selected ? <section className="space-y-4">
              <div className="flex items-center justify-between"><div><h2 className="text-sm font-bold">Editar Breaking Down</h2><p className="mt-1 text-xs text-slate-500">A tela aparecerá no fluxo do quiz.</p></div><button type="button" onClick={removeActiveBreakdown} aria-label="Excluir tela Breaking Down" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button></div>
              <label className="block text-xs font-semibold text-slate-700">Texto do botão<input value={activeBreakdown.buttonText} onChange={(event) => updateActiveBreakdown({ buttonText: event.target.value })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" /></label>
              <label className="block text-xs font-semibold text-slate-700">Posição do botão<select value={activeBreakdown.buttonPosition ?? "after_content"} onChange={(event) => updateActiveBreakdown({ buttonPosition: event.target.value as "before_content" | "after_content" })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal"><option value="before_content">Antes do conteúdo</option><option value="after_content">Depois do conteúdo</option></select></label>
              <label className="block text-xs font-semibold text-slate-700">Posição no quiz<select value={activeBreakdown.afterQuestionId ?? ""} onChange={(event) => updateActiveBreakdown({ afterQuestionId: event.target.value || null })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal"><option value="">Antes da primeira pergunta</option>{questions.map((question, index) => <option key={question.id} value={question.id}>Após pergunta {index + 1}: {question.title || "Sem título"}</option>)}</select></label>
              {questions.find((question) => question.id === activeBreakdown.afterQuestionId)?.options.length ? <label className="block text-xs font-semibold text-slate-700">Exibir somente para esta alternativa<select value={activeBreakdown.triggerOptionId ?? ""} onChange={(event) => updateActiveBreakdown({ triggerOptionId: event.target.value || null })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal"><option value="">Todas as respostas</option>{questions.find((question) => question.id === activeBreakdown.afterQuestionId)?.options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label> : null}
            </section> : selected ? <>
              <div className="mb-4 flex items-center justify-between"><div><h2 className="text-sm font-bold">Editar bloco</h2><p className="mt-1 text-xs text-slate-500">{selectedPaletteItem?.label}</p></div><button type="button" onClick={removeSelected} aria-label="Remover bloco" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button></div>
              {["title", "text", "alert", "arguments", "benefits", "testimonial", "faq", "button", "offer", "contact", "guarantee", "countdown", "loading"].includes(selected.type) && <RichTextEditor label={selected.type === "title" ? "Título" : selected.type === "text" ? "Texto do bloco" : selected.type === "button" ? "Texto do botão" : selected.type === "arguments" ? "Texto dos argumentos" : selected.type === "benefits" ? "Benefícios (um por linha)" : selected.type === "faq" ? "Pergunta e resposta" : selected.type === "offer" ? "Título da oferta" : selected.type === "contact" ? "Chamada de contato" : selected.type === "guarantee" ? "Título da garantia" : selected.type === "countdown" ? "Texto do contador" : selected.type === "loading" ? "Mensagem do carregamento" : "Conteúdo"} value={selected.contentHtml ?? selected.content} placeholder="Escreva o texto aqui..." minHeight={selected.type === "title" ? "min-h-16" : "min-h-24"} onChange={(html, plainText) => updateSelected({ content: plainText, contentHtml: html })} />}
              {selected.type === "offer" && <section className="mt-4 space-y-3"><label className="block text-xs font-semibold text-slate-700">Formato da oferta<select value={selected.offerMode ?? "cash"} onChange={(event) => updateSelected({ offerMode: event.target.value as NonNullable<QuizCanvasBlock["offerMode"]> })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="cash">À vista</option><option value="installments">Parcelada</option><option value="both">À vista e parcelada</option></select></label>{(selected.offerMode ?? "cash") !== "installments" && <><label className="block text-xs font-semibold text-slate-700">Preço à vista<input value={selected.offerPrice ?? ""} onChange={(event) => updateSelected({ offerPrice: event.target.value })} placeholder="R$ 900,00" className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" /></label><label className="block text-xs font-semibold text-slate-700">Preço anterior (opcional)<input value={selected.offerPreviousPrice ?? ""} onChange={(event) => updateSelected({ offerPreviousPrice: event.target.value })} placeholder="R$ 1.200,00" className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" /></label></>}{(selected.offerMode === "installments" || selected.offerMode === "both") && <div className="grid grid-cols-2 gap-2"><label className="block text-xs font-semibold text-slate-700">Parcelas<input type="number" min={1} max={48} value={selected.offerInstallmentCount ?? 12} onChange={(event) => updateSelected({ offerInstallmentCount: Math.min(48, Math.max(1, Number(event.target.value) || 1)) })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" /></label><label className="block text-xs font-semibold text-slate-700">Valor da parcela<input value={selected.offerInstallmentPrice ?? ""} onChange={(event) => updateSelected({ offerInstallmentPrice: event.target.value })} placeholder="R$ 50,00" className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" /></label></div>}</section>}
              {selected.type === "benefits" && <section className="mt-4 space-y-3"><label className="block text-xs font-semibold text-slate-700">Ícone da lista<select value={selected.benefitIcon ?? "check"} onChange={(event) => updateSelected({ benefitIcon: event.target.value as NonNullable<QuizCanvasBlock["benefitIcon"]> })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="check">✓ Confirmação</option><option value="star">★ Estrela</option><option value="arrow">→ Seta</option><option value="heart">♥ Coração</option><option value="shield">Escudo</option></select></label><label className="flex min-h-10 items-center gap-3 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700">Cor dos ícones<input type="color" value={selected.benefitColor ?? theme.buttonColor} onChange={(event) => updateSelected({ benefitColor: event.target.value })} className="ml-auto h-8 w-12 cursor-pointer rounded border-0 bg-transparent p-0" /></label><p className="text-[11px] leading-4 text-slate-500">Escreva um benefício por linha. O ícone e a cor serão aplicados a todos.</p></section>}
              {selected.type === "contact" && <section className="mt-4 space-y-3"><label className="block text-xs font-semibold text-slate-700">Canal<select value={selected.contactChannel ?? "whatsapp"} onChange={(event) => updateSelected({ contactChannel: event.target.value as NonNullable<QuizCanvasBlock["contactChannel"]> })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="whatsapp">WhatsApp</option><option value="phone">Telefone</option><option value="email">E-mail</option><option value="link">Link</option></select></label><label className="block text-xs font-semibold text-slate-700">{selected.contactChannel === "email" ? "Endereço de e-mail" : selected.contactChannel === "link" ? "Endereço do link" : "Telefone com código do país"}<input value={selected.contactValue ?? ""} onChange={(event) => updateSelected({ contactValue: event.target.value })} placeholder={selected.contactChannel === "email" ? "contato@empresa.com" : selected.contactChannel === "link" ? "https://..." : "5511999999999"} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" /></label></section>}
              {selected.type === "guarantee" && <label className="mt-4 block text-xs font-semibold text-slate-700">Prazo da garantia (dias)<input type="number" min={1} max={3650} value={selected.guaranteeDays ?? 7} onChange={(event) => updateSelected({ guaranteeDays: Math.min(3650, Math.max(1, Number(event.target.value) || 1)) })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" /></label>}
              {selected.type === "countdown" && <label className="mt-4 block text-xs font-semibold text-slate-700">Duração (minutos)<input type="number" min={1} max={10080} value={Math.max(1, Math.ceil((selected.countdownSeconds ?? 600) / 60))} onChange={(event) => updateSelected({ countdownSeconds: Math.min(604800, Math.max(60, Number(event.target.value) * 60 || 60)) })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" /></label>}
              {selected.type === "logo" && <><ImageUploadField quizId={initialQuiz.id} label="Imagem do selo ou logotipo" value={selected.imageUrl} onChange={(url) => updateSelected({ imageUrl: url ?? "" })} /><label className="mt-4 block text-xs font-semibold text-slate-700">Texto alternativo<input value={selected.content} onChange={(event) => updateSelected({ content: event.target.value })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" /></label></>}
              {selected.type === "alert" && <section className="space-y-3 rounded-xl border border-slate-200 p-3"><fieldset><legend className="mb-2 block text-xs font-semibold text-slate-700">Ícone do aviso</legend><div className="grid grid-cols-6 gap-2" role="group" aria-label="Ícone do aviso">{ALERT_ICON_CHOICES.map(({ value, label, Icon }) => <button key={value} type="button" title={label} aria-label={label} aria-pressed={(selected.alertIcon ?? "warning") === value} onClick={() => updateSelected({ alertIcon: value })} className={`flex h-10 w-full items-center justify-center rounded-lg border transition ${((selected.alertIcon ?? "warning") === value) ? "border-sky-500 bg-sky-50 ring-1 ring-sky-200" : "border-slate-200 hover:bg-slate-50"}`}><Icon className="h-5 w-5" style={{ color: selected.alertIconColor ?? getAutoContrastColors(selected.alertBackgroundColor ?? "#fffbeb").textColor }} aria-hidden="true" /></button>)}</div></fieldset><label className="flex min-h-10 items-center gap-3 text-xs font-semibold text-slate-700">Cor de fundo<input type="color" value={selected.alertBackgroundColor ?? "#fffbeb"} onChange={(event) => updateSelected({ alertBackgroundColor: event.target.value })} className="ml-auto h-8 w-12 cursor-pointer rounded border-0 bg-transparent p-0" /></label><label className="flex min-h-10 items-center gap-3 text-xs font-semibold text-slate-700">Cor do ícone<input type="color" value={selected.alertIconColor ?? getAutoContrastColors(selected.alertBackgroundColor ?? "#fffbeb").textColor} onChange={(event) => updateSelected({ alertIconColor: event.target.value })} className="ml-auto h-8 w-12 cursor-pointer rounded border-0 bg-transparent p-0" /></label></section>}
              {selected.type === "arguments" && <section className="mt-4 space-y-3"><label className="flex min-h-10 items-center gap-3 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700">Cor dos argumentos<input type="color" value={selected.argumentColor ?? theme.buttonColor} onChange={(event) => updateSelected({ argumentColor: event.target.value })} className="ml-auto h-8 w-12 cursor-pointer rounded border-0 bg-transparent p-0" /></label><label className="block text-xs font-semibold text-slate-700">Símbolo de destaque<select value={selected.argumentSymbol ?? "check"} onChange={(event) => updateSelected({ argumentSymbol: event.target.value as NonNullable<QuizCanvasBlock["argumentSymbol"]> })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal"><option value="check">✓ Correto</option><option value="star">★ Estrela</option><option value="arrow">→ Seta</option><option value="plus">+ Mais</option></select></label></section>}
              {selected.type === "image" && <><ImageUploadField quizId={initialQuiz.id} label="Imagem do bloco" value={selected.imageUrl} onChange={(url) => updateSelected({ imageUrl: url ?? "" })} /><label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-slate-700"><input type="checkbox" checked={Boolean(selected.imageMinimized)} onChange={(event) => updateSelected({ imageMinimized: event.target.checked })} className="h-4 w-4 accent-sky-600" /><span>Minimizar imagem</span></label><label className="mt-4 block text-xs font-semibold text-slate-700">Texto alternativo<input value={selected.content} onChange={(event) => updateSelected({ content: event.target.value })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100" /></label></>}
              {selected.type === "video" && <ImageUploadField quizId={initialQuiz.id} label="Vídeo MP4 ou WebM" value={selected.content || null} allowVideo onChange={(url) => updateSelected({ content: url ?? "" })} />}
              {selected.type === "audio" && <div className="space-y-3"><label className="block text-xs font-semibold text-slate-700">Link do áudio<input type="url" value={selected.content} onChange={(event) => updateSelected({ content: event.target.value })} placeholder="https://.../audio.mp3" className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" /></label><AudioUploadField quizId={initialQuiz.id} value={selected.content} onChange={(url) => updateSelected({ content: url })} /></div>}
              {selected.type === "button" && <><label className="mt-4 block text-xs font-semibold text-slate-700">Ação do botão<select value={selected.buttonAction ?? "link"} onChange={(event) => updateSelected({ buttonAction: event.target.value as "link" | "continue" })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal"><option value="link">Abrir link</option><option value="continue">Continuar o quiz</option></select></label>{selected.buttonAction !== "continue" && <label className="mt-4 block text-xs font-semibold text-slate-700">Link de destino<input type="text" inputMode="url" value={selected.url ?? ""} onChange={(event) => updateSelected({ url: event.target.value })} placeholder="exemplo.com ou https://..." className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" /></label>}<label className="mt-3 block text-xs font-semibold text-slate-700">Alinhamento<select value={selected.buttonAlign ?? "center"} onChange={(event) => updateSelected({ buttonAlign: event.target.value as "left" | "center" | "right" })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal"><option value="left">Esquerda</option><option value="center">Centro</option><option value="right">Direita</option></select></label><label className="mt-3 flex min-h-10 items-center gap-3 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700">Cor do botão<input type="color" value={selected.buttonColor ?? theme.buttonColor} onChange={(event) => updateSelected({ buttonColor: event.target.value })} className="ml-auto h-8 w-12 cursor-pointer rounded border-0 bg-transparent p-0" /></label><label className="mt-2 flex min-h-10 items-center gap-3 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700">Cor do texto<input type="color" value={selected.buttonTextColor ?? theme.buttonTextColor} onChange={(event) => updateSelected({ buttonTextColor: event.target.value })} className="ml-auto h-8 w-12 cursor-pointer rounded border-0 bg-transparent p-0" /></label></>}
              {selected.type === "button" && <section className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3"><h3 className="text-xs font-bold text-slate-700">Aparência do botão</h3><label className="block text-xs font-semibold text-slate-700">Altura<select value={selected.buttonSize ?? "medium"} onChange={(event) => updateSelected({ buttonSize: event.target.value as "small" | "medium" | "large" })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal"><option value="small">Baixa</option><option value="medium">Média</option><option value="large">Alta</option></select></label><label className="block text-xs font-semibold text-slate-700">Largura<select value={selected.buttonWidth ?? "auto"} onChange={(event) => updateSelected({ buttonWidth: event.target.value as "auto" | "wide" | "full" })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal"><option value="auto">Ajustada ao texto</option><option value="wide">Larga</option><option value="full">Largura total</option></select></label><label className="flex min-h-10 items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700">Fundo do botão<input type="color" value={selected.buttonColor ?? theme.buttonColor} onChange={(event) => updateSelected({ buttonColor: event.target.value })} className="ml-auto h-8 w-12 cursor-pointer rounded border-0 bg-transparent p-0" /></label><label className="flex min-h-10 items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700">Cor do texto<input type="color" value={selected.buttonTextColor ?? theme.buttonTextColor} onChange={(event) => updateSelected({ buttonTextColor: event.target.value })} className="ml-auto h-8 w-12 cursor-pointer rounded border-0 bg-transparent p-0" /></label><label className="block text-xs font-semibold text-slate-700">Emoji<select value={selected.buttonEmoji ?? ""} onChange={(event) => updateSelected({ buttonEmoji: event.target.value })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal"><option value="">Sem emoji</option>{["✨", "✅", "🚀", "💬", "💙", "🎯", "👉", "😊"].map((emoji) => <option key={emoji} value={emoji}>{emoji}</option>)}</select></label></section>}
              {selected.type === "table" && <div className="space-y-3"><p className="text-xs leading-5 text-slate-500">Edite o texto de cada célula. Você também pode adicionar linhas e colunas.</p><div className="space-y-3">{(selected.tableHeaders ?? []).map((text, columnIndex) => <RichTextEditor key={`header:${columnIndex}`} label={`Cabeçalho ${columnIndex + 1}`} value={selected.tableHeadersHtml?.[columnIndex] ?? text} minHeight="min-h-14" onChange={(html, plainText) => updateSelected({ tableHeaders: selected.tableHeaders?.map((cell, index) => index === columnIndex ? plainText : cell), tableHeadersHtml: (selected.tableHeadersHtml ?? selected.tableHeaders ?? []).map((cell, index) => index === columnIndex ? html : selected.tableHeadersHtml?.[index] ?? cell) })} />)}{(selected.tableRows ?? []).map((row, rowIndex) => <div key={`row:${rowIndex}`} className="space-y-2 rounded-xl border border-slate-200 p-3"><p className="text-xs font-semibold text-slate-600">Linha {rowIndex + 1}</p>{row.map((text, columnIndex) => <RichTextEditor key={`cell:${rowIndex}:${columnIndex}`} label={`Célula ${columnIndex + 1}`} value={selected.tableRowsHtml?.[rowIndex]?.[columnIndex] ?? text} minHeight="min-h-14" onChange={(html, plainText) => updateSelected({ tableRows: selected.tableRows?.map((currentRow, index) => index === rowIndex ? currentRow.map((cell, cellIndex) => cellIndex === columnIndex ? plainText : cell) : currentRow), tableRowsHtml: (selected.tableRowsHtml ?? selected.tableRows ?? []).map((currentRow, index) => index === rowIndex ? currentRow.map((cell, cellIndex) => cellIndex === columnIndex ? html : selected.tableRowsHtml?.[index]?.[cellIndex] ?? cell) : currentRow) })} />)}</div>)}</div><div className="flex gap-2"><button type="button" onClick={() => updateSelected({ tableHeaders: [...(selected.tableHeaders ?? []), `Coluna ${(selected.tableHeaders?.length ?? 0) + 1}`], tableHeadersHtml: [...(selected.tableHeadersHtml ?? selected.tableHeaders ?? []), `Coluna ${(selected.tableHeaders?.length ?? 0) + 1}`], tableRows: (selected.tableRows ?? []).map((row) => [...row, ""]), tableRowsHtml: (selected.tableRowsHtml ?? selected.tableRows ?? []).map((row) => [...row, ""]) })} className="min-h-9 flex-1 rounded-lg border border-dashed border-slate-300 text-xs font-semibold text-slate-600">+ Coluna</button><button type="button" onClick={() => updateSelected({ tableRows: [...(selected.tableRows ?? []), (selected.tableHeaders ?? []).map(() => "")], tableRowsHtml: [...(selected.tableRowsHtml ?? selected.tableRows ?? []), (selected.tableHeaders ?? []).map(() => "")] })} className="min-h-9 flex-1 rounded-lg border border-dashed border-slate-300 text-xs font-semibold text-slate-600">+ Linha</button></div></div>}
              {selected.type === "columns" && <section className="space-y-4"><label className="block text-xs font-semibold text-slate-700">Quantidade de colunas<select value={selected.columnsLayout?.columns ?? 2} onChange={(event) => { const count = Number(event.target.value) as 2 | 3; updateSelectedColumns((layout) => { const items = [...layout.items]; while (items.length < count) items.push({ id: crypto.randomUUID(), type: "text", text: `Texto da coluna ${items.length + 1}`, imageUrl: null }); return { ...layout, columns: count, items: items.slice(0, count) }; }); }} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal"><option value={2}>2 colunas</option><option value={3}>3 colunas</option></select></label>{(selected.columnsLayout?.items ?? []).map((item, index) => <div key={item.id} className="space-y-3 rounded-xl border border-slate-200 p-3"><p className="text-xs font-semibold text-slate-600">Coluna {index + 1}</p><label className="block text-xs font-medium text-slate-600">Conteúdo<select value={item.type} onChange={(event) => updateSelectedColumns((layout) => ({ ...layout, items: layout.items.map((current) => current.id === item.id ? { ...current, type: event.target.value as "text" | "image" | "video" } : current) }))} className="mt-1.5 min-h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs"><option value="text">Texto</option><option value="image">Imagem</option><option value="video">Vídeo</option></select></label>{item.type === "text" ? <RichTextEditor label={`Texto da coluna ${index + 1}`} value={item.html ?? item.text} placeholder="Escreva o texto da coluna" minHeight="min-h-20" onChange={(html, text) => updateSelectedColumns((layout) => ({ ...layout, items: layout.items.map((current) => current.id === item.id ? { ...current, text, html } : current) }))} /> : <ImageUploadField quizId={initialQuiz.id} label={item.type === "video" ? `Vídeo da coluna ${index + 1}` : `Imagem da coluna ${index + 1}`} value={item.imageUrl} allowVideo={item.type === "video"} onChange={(imageUrl) => updateSelectedColumns((layout) => ({ ...layout, items: layout.items.map((current) => current.id === item.id ? { ...current, imageUrl } : current) }))} />}</div>)}</section>}
              {selected.type === "divider" && <section className="mt-4 space-y-3"><p className="text-sm leading-6 text-slate-600">Uma linha leve para separar seções da sua página.</p><label className="block text-xs font-semibold text-slate-700">Espaçamento vertical <span className="font-normal text-slate-500">{selected.dividerSpacing ?? 24}px</span><input type="range" min={0} max={96} step={4} value={selected.dividerSpacing ?? 24} onChange={(event) => updateSelected({ dividerSpacing: Number(event.target.value) })} className="mt-2 w-full accent-sky-600" /><span className="flex justify-between text-[10px] font-normal text-slate-500"><span>Sem espaço</span><span>Amplo</span></span></label></section>}
              {selected.type === "loading" && <section className="space-y-3"><p className="text-xs leading-5 text-slate-500">Os blocos que vêm depois deste elemento só aparecem quando o carregamento terminar.</p><label className="block text-xs font-semibold text-slate-700">Estilo<select value={selected.loadingIndicatorStyle ?? "linear"} onChange={(event) => updateSelected({ loadingIndicatorStyle: event.target.value as NonNullable<QuizCanvasBlock["loadingIndicatorStyle"]> })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal"><option value="linear">Barra linear</option><option value="circular">Círculo</option><option value="segmented">Barra segmentada</option><option value="dots">Pontos</option></select></label><label className="block text-xs font-semibold text-slate-700">Duração (segundos)<input type="number" min={1} max={120} value={selected.loadingDurationSeconds ?? 5} onChange={(event) => updateSelected({ loadingDurationSeconds: Math.min(120, Math.max(1, Number(event.target.value) || 1)) })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal" /></label><label className="block text-xs font-semibold text-slate-700">Largura do elemento <span className="font-normal text-slate-500">{selected.loadingWidth ?? 320}px</span><input type="range" min={160} max={640} step={16} value={selected.loadingWidth ?? 320} onChange={(event) => updateSelected({ loadingWidth: Number(event.target.value) })} className="mt-2 w-full accent-sky-600" /></label><label className="block text-xs font-semibold text-slate-700">Altura da barra <span className="font-normal text-slate-500">{selected.loadingBarHeight ?? 6}px</span><input type="range" min={2} max={24} step={1} value={selected.loadingBarHeight ?? 6} onChange={(event) => updateSelected({ loadingBarHeight: Number(event.target.value) })} className="mt-2 w-full accent-sky-600" /></label><label className="flex min-h-10 items-center gap-3 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700">Cor da barra ou indicador<input type="color" value={selected.loadingColor ?? theme.buttonColor} onChange={(event) => updateSelected({ loadingColor: event.target.value })} className="ml-auto h-8 w-12 cursor-pointer rounded border-0 bg-transparent p-0" /></label><label className="flex min-h-10 items-center gap-3 rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-700">Cor do fundo da barra<input type="color" value={selected.loadingTrackColor ?? "#e5e7eb"} onChange={(event) => updateSelected({ loadingTrackColor: event.target.value })} className="ml-auto h-8 w-12 cursor-pointer rounded border-0 bg-transparent p-0" /></label><label className="block text-xs font-semibold text-slate-700">Posição da porcentagem<select value={selected.loadingPercentagePosition ?? "below"} onChange={(event) => updateSelected({ loadingPercentagePosition: event.target.value as NonNullable<QuizCanvasBlock["loadingPercentagePosition"]> })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"><option value="above">Acima</option><option value="below">Abaixo</option><option value="inside">Dentro do indicador</option><option value="left">À esquerda</option><option value="right">À direita</option><option value="hidden">Ocultar porcentagem</option></select></label><label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-700"><input type="checkbox" checked={selected.loadingShowGraphic ?? true} onChange={(event) => updateSelected({ loadingShowGraphic: event.target.checked })} className="mt-0.5 h-4 w-4 accent-sky-600" /><span>Mostrar gráfico decorativo</span></label><label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-700"><input type="checkbox" checked={selected.loadingShowLabel ?? true} onChange={(event) => updateSelected({ loadingShowLabel: event.target.checked })} className="mt-0.5 h-4 w-4 accent-sky-600" /><span>Mostrar mensagem de carregamento</span></label><label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-700"><input type="checkbox" checked={selected.hideAfterLoading ?? false} onChange={(event) => updateSelected({ hideAfterLoading: event.target.checked })} className="mt-0.5 h-4 w-4 accent-sky-600" /><span>Sumir depois de carregar</span></label></section>}
            </> : <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center text-sm text-slate-500">Selecione um bloco na página para editar.</div>}
            {activeQuestion && <section className="mt-6 border-t border-slate-200 pt-5"><div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-bold">Configurar pergunta</h2><button type="button" onClick={removeActiveQuestion} aria-label="Excluir quadro" className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600"><Trash2 className="h-4 w-4" /></button></div><RichTextEditor label="Enunciado" value={activeQuestion.appearance_config.titleHtml ?? activeQuestion.title} placeholder="Escreva a pergunta" minHeight="min-h-20" onChange={(html, text) => updateActiveQuestion((question) => ({ ...question, title: text, appearance_config: { ...question.appearance_config, titleHtml: html } }))} /><div className="mt-4"><RichTextEditor label="Descrição" value={activeQuestion.appearance_config.descriptionHtml ?? activeQuestion.description ?? ""} placeholder="Adicione uma descrição" minHeight="min-h-16" onChange={(html, text) => updateActiveQuestion((question) => ({ ...question, description: text || null, appearance_config: { ...question.appearance_config, descriptionHtml: html } }))} /></div><label className="mt-4 block text-xs font-semibold text-slate-700">Tipo<select value={activeQuestion.type} onChange={(event) => updateActiveQuestion((question) => changeQuestionType(question, event.target.value as QuestionType))} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal">{(["single_choice", "multiple_choice", "image_choice", "image_question", "short_text", "long_text", "name", "email", "phone", "number", "date", "rating"] as QuestionType[]).map((type) => <option key={type} value={type}>{QUESTION_TYPE_META[type].label}</option>)}</select></label><AnswerVariableConfig question={activeQuestion} onChange={updateActiveQuestion} className="mt-4" />{QUESTION_TYPE_META[activeQuestion.type].hasOptions && <>{activeQuestion.options.map((option, index) => <div key={option.id} className="mt-4 rounded-xl border border-slate-200 p-3"><div className="mb-2 flex items-center justify-between gap-2"><span className="text-xs font-semibold text-slate-700">Alternativa {index + 1} ({String.fromCharCode(65 + index)})</span>{activeQuestion.options.length > 1 && renderRemoveOptionButton(option.id, index, "flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500")}</div><RichTextEditor label={`Alternativa ${index + 1}`} showLabel={false} value={option.labelHtml ?? option.label} minHeight="min-h-14" onChange={(html, text) => updateActiveQuestion((question) => ({ ...question, options: question.options.map((item) => item.id === option.id ? { ...item, label: text, value: text, labelHtml: html } : item) }))} />{(activeQuestion.type === "image_choice" || activeQuestion.type === "image_question") && <ImageUploadField quizId={initialQuiz.id} label={`Imagem da alternativa ${index + 1}`} value={option.image_url} onChange={(url) => updateActiveQuestion((question) => ({ ...question, options: question.options.map((item) => item.id === option.id ? { ...item, image_url: url } : item) }))} />}</div>)}<button type="button" onClick={() => updateActiveQuestion(addQuestionOption)} className="mt-3 min-h-10 w-full rounded-lg border border-dashed border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50">+ Adicionar alternativa</button></>}</section>}
            {activeStep === "welcome" && <><label className="mt-5 block text-xs font-semibold text-slate-700">Botão de início<input value={settings.welcome.buttonText} onChange={(event) => updateWelcomeButton({ buttonText: event.target.value })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100" /></label><label className="mt-3 block text-xs font-semibold text-slate-700">Posição do botão<select value={settings.welcome.buttonPosition ?? "after_content"} onChange={(event) => updateWelcomeButton({ buttonPosition: event.target.value as "before_content" | "after_content" })} className="mt-2 min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal"><option value="before_content">Antes do conteúdo</option><option value="after_content">Depois do conteúdo</option></select></label></>}
            {message && <p className={`mt-4 rounded-lg px-3 py-2 text-xs ${saveState === "error" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`} role="status">{message}</p>}
            <div className="mt-6 rounded-xl bg-sky-50 p-3 text-xs leading-5 text-sky-900">Os blocos ficam nesta etapa do quiz. Arraste para organizar a ordem, selecione para editar e abra a prévia para testar a jornada completa.</div>
            </>}
          </aside>
        </div>
      </DndContext>
    </main>
  );
}
