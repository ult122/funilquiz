"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import {
  CircleHelp,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Palette,
  Sliders,
  Activity,
  Globe,
  Info,
} from "lucide-react";
import {
  QUESTION_TYPE_META,
  type QuizBreakdownScreen,
  type QuestionType,
  type QuizOption,
  type QuizQuestion,
  type QuizReportCategory,
  type QuizSettingsConfig,
  type QuizThemeConfig,
} from "@/lib/quiz/types";
import type { EditorSelection } from "./QuestionSidebar";
import { ImageUploadField } from "./ImageUploadField";
import { ColumnBlocksEditor } from "./ColumnBlocksEditor";
import { ThemeCustomizer } from "./ThemeCustomizer";
import { Button } from "@/components/ui/Button";
import { wouldCreateFlowCycle } from "@/lib/quiz/flow";
import { RichTextEditor } from "./RichTextEditor";
import { getBreakdownContentOrder, getQuestionContentOrder } from "@/lib/quiz/breakdown";
import { getEndingContentOrder, getWelcomeContentOrder } from "@/lib/quiz/contentColumns";
import {
  normalizeGoogleAdsConversionId,
  normalizeGoogleAdsConversionLabel,
  normalizeCustomDomain,
  normalizeMetaPixelId,
} from "@/lib/quiz/tracking";

function HelpHint({ text }: { text: string }) {
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const popoverRef = React.useRef<HTMLDivElement>(null);
  const closeTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const pinnedRef = React.useRef(false);
  const [open, setOpen] = React.useState(false);
  const [position, setPosition] = React.useState({ top: 12, left: 12, width: 280 });

  React.useLayoutEffect(() => {
    if (!open) return;
    const updatePosition = () => {
      const trigger = triggerRef.current;
      const popover = popoverRef.current;
      if (!trigger || !popover) return;
      const padding = 12;
      const width = Math.max(0, Math.min(280, window.innerWidth - padding * 2));
      const rect = trigger.getBoundingClientRect();
      const left = Math.max(padding, Math.min(rect.left, window.innerWidth - width - padding));
      const height = Math.min(popover.scrollHeight, window.innerHeight - padding * 2);
      const below = rect.bottom + 8;
      const top = below + height <= window.innerHeight - padding
        ? below
        : Math.max(padding, rect.top - height - 8);
      setPosition({ top, left, width });
    };
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      pinnedRef.current = false;
      setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        pinnedRef.current = false;
        setOpen(false);
      }
    };
    updatePosition();
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open]);

  function cancelClose() {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = null;
  }

  function scheduleClose() {
    cancelClose();
    if (!pinnedRef.current) {
      closeTimerRef.current = setTimeout(() => setOpen(false), 180);
    }
  }

  React.useEffect(() => () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
  }, []);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label="Ajuda sobre a ordem do conteúdo"
        aria-expanded={open}
        onMouseEnter={() => { cancelClose(); setOpen(true); }}
        onMouseLeave={scheduleClose}
        onFocus={() => setOpen(true)}
        onClick={() => {
          pinnedRef.current = !pinnedRef.current;
          setOpen(pinnedRef.current);
        }}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
      >
        <CircleHelp className="h-3.5 w-3.5" />
      </button>
      {open && typeof document !== "undefined" && createPortal(
        <div
          ref={popoverRef}
          role="tooltip"
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
          style={{ top: position.top, left: position.left, width: position.width, maxHeight: "calc(100vh - 24px)" }}
          className="fixed z-[100] overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 text-xs leading-5 text-slate-600 shadow-xl"
        >
          {text}
        </div>,
        document.body
      )}
    </>
  );
}

function HideContentCardControl({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
      <label className="flex min-w-0 cursor-pointer items-center gap-2.5">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="h-4 w-4 shrink-0 rounded border-slate-300 accent-slate-900"
        />
        <span className="text-xs font-medium text-slate-700">Desativar caixa do conteúdo</span>
      </label>
      <HelpHint text="Remove apenas o fundo e a borda da caixa. Título, descrição, imagem, respostas e os demais elementos continuam visíveis." />
    </div>
  );
}

export function PropertiesPanel({
  quizId,
  slug,
  onSlugChange,
  selection,
  questions,
  theme,
  settings,
  canUseTracking = true,
  canManageDomain = true,
  flowMode = false,
  collapsed = false,
  onToggleCollapsed,
  onChangeTheme,
  onChangeSettings,
  onUpdateQuestion,
}: {
  quizId: string;
  slug: string;
  onSlugChange: (slug: string) => void;
  selection: EditorSelection;
  questions: QuizQuestion[];
  theme: QuizThemeConfig;
  settings: QuizSettingsConfig;
  canUseTracking?: boolean;
  canManageDomain?: boolean;
  flowMode?: boolean;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  onChangeTheme: (theme: QuizThemeConfig) => void;
  onChangeSettings: (settings: QuizSettingsConfig) => void;
  onUpdateQuestion: (questionId: string, updater: (q: QuizQuestion) => QuizQuestion) => void;
}) {
  const [tab, setTab] = React.useState<
    "element" | "theme" | "tracking" | "domain"
  >("element");

  const selectedQuestion =
    selection.kind === "question"
      ? questions.find((q) => q.id === selection.questionId) ?? null
      : null;
  const selectedBreakdown =
    selection.kind === "breakdown"
      ? settings.breakdowns.find((screen) => screen.id === selection.breakdownId) ??
        null
      : null;
  const invalidMetaPixelId =
    Boolean(settings.tracking.metaPixelId) &&
    !normalizeMetaPixelId(settings.tracking.metaPixelId);
  const invalidGoogleAdsId =
    Boolean(settings.tracking.googleAdsConversionId) &&
    !normalizeGoogleAdsConversionId(settings.tracking.googleAdsConversionId);
  const invalidGoogleAdsLabel =
    Boolean(settings.tracking.googleAdsConversionLabel) &&
    !normalizeGoogleAdsConversionLabel(
      settings.tracking.googleAdsConversionLabel
    );
  const [domainInput, setDomainInput] = React.useState("");
  const [domainInfo, setDomainInfo] = React.useState<{
    domain: {
      hostname: string;
      status: "pending" | "active";
      verification: {
        domain: string;
        type: string;
        value: string;
        reason?: string;
      }[];
    } | null;
    subdomainHostname: string | null;
    domainsConfigured: boolean;
    featureAvailable?: boolean;
  } | null>(null);
  const [domainLoading, setDomainLoading] = React.useState(true);
  const [domainBusy, setDomainBusy] = React.useState(false);
  const [domainError, setDomainError] = React.useState<string | null>(null);
  const [domainMessage, setDomainMessage] = React.useState<string | null>(null);
  const invalidCustomDomain =
    Boolean(domainInput) && !normalizeCustomDomain(domainInput);

  React.useEffect(() => {
    let active = true;

    async function loadDomainInfo() {
      setDomainLoading(true);
      setDomainError(null);
      try {
        const response = await fetch(`/api/quizzes/${quizId}/domain`);
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error ?? "Não foi possível carregar os domínios.");
        }
        if (active) {
          setDomainInfo(data);
          setDomainInput(data.domain?.hostname ?? "");
        }
      } catch (error) {
        if (active) {
          setDomainError(
            error instanceof Error
              ? error.message
              : "Não foi possível carregar os domínios."
          );
        }
      } finally {
        if (active) setDomainLoading(false);
      }
    }

    void loadDomainInfo();
    return () => {
      active = false;
    };
  }, [quizId]);

  async function submitDomainAction(
    action: "add" | "verify" | "remove"
  ) {
    setDomainBusy(true);
    setDomainError(null);
    setDomainMessage(null);
    try {
      const response = await fetch(
        action === "verify"
          ? `/api/quizzes/${quizId}/domain/verify`
          : `/api/quizzes/${quizId}/domain`,
        {
          method: action === "add" ? "POST" : action === "verify" ? "POST" : "DELETE",
          ...(action === "add"
            ? {
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ hostname: domainInput }),
              }
            : {}),
        }
      );
      const data = await response.json();
      if (data.domain && domainInfo) {
        setDomainInfo({ ...domainInfo, domain: data.domain });
        setDomainInput(data.domain.hostname);
      }
      if (!response.ok) {
        throw new Error(data.error ?? "Não foi possível atualizar o domínio.");
      }

      if (action === "remove") {
        if (domainInfo) setDomainInfo({ ...domainInfo, domain: null });
        setDomainInput("");
        setDomainMessage("Domínio removido.");
      } else {
        setDomainMessage(
          action === "verify" ? "Domínio verificado e ativo." : "Domínio cadastrado."
        );
      }
    } catch (error) {
      setDomainError(
        error instanceof Error
          ? error.message
          : "Não foi possível atualizar o domínio."
      );
    } finally {
      setDomainBusy(false);
    }
  }

  function updateReportCategory(
    categoryId: string,
    patch: Partial<QuizReportCategory>
  ) {
    onChangeSettings({
      ...settings,
      report: {
        ...settings.report,
        categories: settings.report.categories.map((category) =>
          category.id === categoryId ? { ...category, ...patch } : category
        ),
      },
    });
  }

  return (
    <aside
      className="flow-glass-panel flex h-full flex-col rounded-[22px] border shadow-[-1px_0_18px_rgba(20,20,25,0.08)]"
    >
      {collapsed && flowMode ? (
        <div className="flex h-full flex-row items-center justify-between px-3 lg:flex-col lg:justify-start lg:gap-3 lg:px-0 lg:py-3">
          <span className="text-[10px] font-semibold text-[#5b5b61] lg:[writing-mode:vertical-rl] lg:rotate-180">
            Propriedades
          </span>
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label="Expandir painel de propriedades"
            title="Expandir painel de propriedades"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/80 bg-white/65 text-[#5b5b61] transition-colors hover:bg-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>
      ) : (
      <>
      <div className="flex items-center justify-between border-b border-white/45 bg-white/14 px-4 py-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#424248]">
            Painel do quiz
          </span>
          {flowMode && <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label="Minimizar painel de propriedades"
            title="Minimizar painel de propriedades"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#6e6e73] transition-colors hover:bg-white hover:text-[#1d1d1f]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>}
      </div>
      <div
        className={`grid ${canManageDomain ? "grid-cols-4" : "grid-cols-3"} border-b border-white/45 bg-white/16`}
      >
        <button
          type="button"
          onClick={() => setTab("element")}
          className={`flex flex-col items-center justify-center gap-1 border-b-2 py-2.5 text-[10px] font-semibold transition-colors cursor-pointer ${
            tab === "element"
              ? "border-[#1d1d1f] bg-white/44 text-[#1d1d1f]"
              : "border-transparent text-[#62626a] hover:bg-white/28 hover:text-[#424248]"
          }`}
        >
          <Sliders className="h-4 w-4" />
          Propriedades
        </button>
        <button
          type="button"
          onClick={() => setTab("theme")}
          className={`flex flex-col items-center justify-center gap-1 border-b-2 py-2.5 text-[10px] font-semibold transition-colors cursor-pointer ${
            tab === "theme"
              ? "border-[#1d1d1f] bg-white/44 text-[#1d1d1f]"
              : "border-transparent text-[#62626a] hover:bg-white/28 hover:text-[#424248]"
          }`}
        >
          <Palette className="h-4 w-4" />
          Personalizar
        </button>
        <button
          type="button"
          onClick={() => setTab("tracking")}
          className={`flex flex-col items-center justify-center gap-1 border-b-2 py-2.5 text-[10px] font-semibold transition-colors cursor-pointer ${
            tab === "tracking"
              ? "border-[#1d1d1f] bg-white/44 text-[#1d1d1f]"
              : "border-transparent text-[#62626a] hover:bg-white/28 hover:text-[#424248]"
          }`}
        >
          <Activity className="h-4 w-4" />
          Rastreamento
        </button>
        {canManageDomain && <button
          type="button"
          title="Domínio próprio"
          onClick={() => setTab("domain")}
          className={`flex flex-col items-center justify-center gap-1 border-b-2 py-2.5 text-[10px] font-semibold transition-colors cursor-pointer ${
            tab === "domain"
              ? "border-[#1d1d1f] bg-white/44 text-[#1d1d1f]"
              : "border-transparent text-[#62626a] hover:bg-white/28 hover:text-[#424248]"
          }`}
        >
          <Globe className="h-4 w-4" />
          Domínio
        </button>}
      </div>

      <div
        className="flex-1 overflow-y-auto bg-white/12 p-4"
      >
        {tab === "theme" ? (
          <ThemeCustomizer quizId={quizId} theme={theme} onChange={onChangeTheme} />
        ) : tab === "tracking" ? (
          !canUseTracking ? (
            <div className="rounded-xl border border-violet-200 bg-violet-50 p-4 text-xs leading-5 text-violet-950">
              <p className="font-semibold">Rastreamento disponível nos planos pagos</p>
              <p className="mt-1">Faça upgrade para configurar Pixel da Meta e Google Ads neste quiz.</p>
              <a href="/planos" className="mt-3 inline-block font-semibold underline">Ver planos</a>
            </div>
          ) :
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Rastreamento de conversões
              </h3>
              <p className="mt-1 text-[11px] leading-4 text-slate-500">
                Configure os pixels deste quiz. Eles registram a visualização e,
                quando aplicável, a conclusão como lead. A prévia não envia eventos.
              </p>
            </div>

            <label className="block text-xs font-medium text-slate-700">
              ID do Pixel da Meta
              <input
                type="text"
                inputMode="numeric"
                aria-invalid={invalidMetaPixelId}
                value={settings.tracking.metaPixelId}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    tracking: {
                      ...settings.tracking,
                      metaPixelId: e.target.value,
                    },
                  })
                }
                placeholder="Ex.: 123456789012345"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
              {invalidMetaPixelId && (
                <span className="mt-1 block text-[11px] text-rose-600">
                  Informe apenas o ID numérico do Pixel da Meta.
                </span>
              )}
            </label>

            <label className="block text-xs font-medium text-slate-700">
              ID de conversão do Google Ads
              <input
                type="text"
                aria-invalid={invalidGoogleAdsId}
                value={settings.tracking.googleAdsConversionId}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    tracking: {
                      ...settings.tracking,
                      googleAdsConversionId: e.target.value,
                    },
                  })
                }
                placeholder="Ex.: AW-123456789"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
              {invalidGoogleAdsId && (
                <span className="mt-1 block text-[11px] text-rose-600">
                  Informe um ID válido no formato AW-123456789.
                </span>
              )}
            </label>

            <label className="block text-xs font-medium text-slate-700">
              Rótulo da conversão (opcional)
              <input
                type="text"
                aria-invalid={invalidGoogleAdsLabel}
                value={settings.tracking.googleAdsConversionLabel}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    tracking: {
                      ...settings.tracking,
                      googleAdsConversionLabel: e.target.value,
                    },
                  })
                }
                placeholder="Rótulo da ação de conversão"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
              <span className="mt-1 block text-[11px] leading-4 text-slate-500">
                Sem rótulo, o Google Ads não envia o evento de conversão.
              </span>
              {invalidGoogleAdsLabel && (
                <span className="mt-1 block text-[11px] text-rose-600">
                  O rótulo deve ter entre 1 e 256 caracteres.
                </span>
              )}
            </label>
          </div>
        ) : tab === "domain" ? (
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Endereços deste quiz
              </h3>
              <p className="mt-1 text-[11px] leading-4 text-slate-500">
                Use o subdomínio gratuito da plataforma ou conecte um domínio seu.
              </p>
            </div>

            {domainLoading ? (
              <p className="text-xs text-slate-500">Carregando endereços...</p>
            ) : domainInfo && !domainInfo.featureAvailable ? (
              <div className="rounded-xl border border-violet-200 bg-violet-50 p-4 text-xs leading-5 text-violet-950">
                <p className="font-semibold">Domínio próprio disponível nos planos pagos</p>
                <p className="mt-1">Faça upgrade para conectar seu próprio domínio ao quiz.</p>
                <a href="/planos" className="mt-3 inline-block font-semibold underline">Ver planos</a>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs font-semibold text-slate-800">
                    Subdomínio gratuito
                  </p>
                  {domainInfo?.subdomainHostname ? (
                    <a
                      href={`https://${domainInfo.subdomainHostname}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 block break-all text-xs text-blue-700 underline"
                    >
                      https://{domainInfo.subdomainHostname}
                    </a>
                  ) : (
                    <p className="mt-1 text-[11px] leading-4 text-amber-800">
                      Configure PLATFORM_DOMAIN e o DNS curinga da plataforma para ativar
                      este endereço.
                    </p>
                  )}
                  {domainInfo?.subdomainHostname && (
                    <p className="mt-1 text-[11px] leading-4 text-slate-500">
                      O subdomínio acompanha o slug do quiz e não usa a cota de domínios
                      próprios da Vercel.
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-800">
                    Domínio próprio
                  </p>
                  {!domainInfo?.domain ? (
                    <>
                      <label className="block text-xs font-medium text-slate-700">
                        Domínio ou subdomínio
                        <input
                          type="text"
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          aria-invalid={invalidCustomDomain}
                          value={domainInput}
                          onChange={(event) => setDomainInput(event.target.value)}
                          placeholder="quiz.suaempresa.com.br"
                          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                        />
                        {invalidCustomDomain && (
                          <span className="mt-1 block text-[11px] text-rose-600">
                            Informe um domínio válido, sem https:// ou caminho.
                          </span>
                        )}
                      </label>
                      <Button
                        size="sm"
                        loading={domainBusy}
                        disabled={!domainInput || invalidCustomDomain || !domainInfo?.domainsConfigured}
                        onClick={() => void submitDomainAction("add")}
                      >
                        Conectar domínio
                      </Button>
                      {!domainInfo?.domainsConfigured && (
                        <p className="text-[11px] leading-4 text-amber-800">
                          A integração Vercel ainda não foi configurada no servidor.
                        </p>
                      )}
                    </>
                  ) : (
                    <div className="rounded-xl border border-slate-200 p-3">
                      <a
                        href={`https://${domainInfo.domain.hostname}`}
                        target="_blank"
                        rel="noreferrer"
                        className="break-all text-xs text-blue-700 underline"
                      >
                        https://{domainInfo.domain.hostname}
                      </a>
                      <p
                        className={`mt-1 text-[11px] font-medium ${
                          domainInfo.domain.status === "active"
                            ? "text-emerald-700"
                            : "text-amber-700"
                        }`}
                      >
                        {domainInfo.domain.status === "active"
                          ? "Ativo"
                          : "Aguardando configuração do DNS"}
                      </p>
                      {domainInfo.domain.status === "pending" && (
                        <>
                          <div className="mt-2 rounded-lg bg-blue-50 p-2 text-[11px] leading-4 text-blue-900">
                            <p className="font-semibold">Configure o DNS na Vercel</p>
                            <p className="mt-1">
                              Use o endereço e os registros exibidos em Vercel → Project
                              Settings → Domains. Normalmente, o domínio raiz usa A
                              apontando para 76.76.21.21 e um subdomínio usa CNAME para
                              cname.vercel-dns.com. Se aparecer um desafio TXT abaixo,
                              configure também esse registro.
                            </p>
                            {domainInfo.domain.verification.map((challenge) => (
                              <p
                                key={`${challenge.domain}-${challenge.type}-${challenge.value}`}
                                className="mt-2 break-all font-mono"
                              >
                                {challenge.type} {challenge.domain} → {challenge.value}
                              </p>
                            ))}
                          </div>
                          <Button
                            className="mt-2"
                            variant="outline"
                            size="sm"
                            loading={domainBusy}
                            disabled={!domainInfo.domainsConfigured}
                            onClick={() => void submitDomainAction("verify")}
                          >
                            Verificar DNS
                          </Button>
                        </>
                      )}
                      <Button
                        className="mt-2"
                        variant="ghost"
                        size="sm"
                        loading={domainBusy}
                        disabled={!domainInfo.domainsConfigured}
                        onClick={() => void submitDomainAction("remove")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remover domínio
                      </Button>
                    </div>
                  )}
                </div>

                {domainError && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-[11px] leading-4 text-rose-700">
                    {domainError}
                  </p>
                )}
                {domainMessage && (
                  <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-[11px] leading-4 text-emerald-700">
                    {domainMessage}
                  </p>
                )}
              </>
            )}
          </div>
        ) : selection.kind === "welcome" ? (
          <div className="space-y-4">
            <HideContentCardControl
              checked={settings.welcome.hideContentCard ?? false}
              onChange={(hideContentCard) => onChangeSettings({
                ...settings,
                welcome: { ...settings.welcome, hideContentCard },
              })}
            />
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Tela Inicial
            </h3>
            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 cursor-pointer">
              <span className="text-xs font-medium text-slate-800">
                Exibir tela inicial antes das perguntas
              </span>
              <input
                type="checkbox"
                checked={settings.welcome.enabled}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    welcome: { ...settings.welcome, enabled: e.target.checked },
                  })
                }
                className="h-4 w-4 rounded accent-blue-600"
              />
            </label>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Título inicial
              </label>
              <input
                type="text"
                value={settings.welcome.title}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    welcome: { ...settings.welcome, title: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Descrição
              </label>
              <textarea
                rows={3}
                value={settings.welcome.description}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    welcome: { ...settings.welcome, description: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Texto do botão iniciar
              </label>
              <input
                type="text"
                value={settings.welcome.buttonText}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    welcome: { ...settings.welcome, buttonText: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 cursor-pointer">
              <span className="text-xs font-medium text-slate-800">
                Mostrar quantidade de perguntas
              </span>
              <input
                type="checkbox"
                checked={settings.welcome.showQuestionCount}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    welcome: {
                      ...settings.welcome,
                      showQuestionCount: e.target.checked,
                    },
                  })
                }
                className="h-4 w-4 rounded accent-blue-600"
              />
            </label>

            <ImageUploadField
              quizId={quizId}
              label="Imagem ou vídeo da tela inicial"
              value={settings.welcome.imageUrl}
              allowVideo
              onChange={(url) =>
                onChangeSettings({
                  ...settings,
                  welcome: { ...settings.welcome, imageUrl: url },
                })
              }
            />
            <ColumnBlocksEditor
              quizId={quizId}
              blocks={settings.welcome.columnBlocks ?? []}
              order={getWelcomeContentOrder(settings.welcome)}
              baseItems={[{ key: "image", label: "Imagem" }, { key: "title", label: "Título" }, { key: "description", label: "Descrição" }]}
              onChange={(columnBlocks, contentOrder) => onChangeSettings({
                ...settings,
                welcome: { ...settings.welcome, columnBlocks, contentOrder },
              })}
            />
          </div>
        ) : selection.kind === "ending" ? (
          <div className="space-y-4">
            <HideContentCardControl
              checked={settings.ending.hideContentCard ?? false}
              onChange={(hideContentCard) => onChangeSettings({
                ...settings,
                ending: { ...settings.ending, hideContentCard },
              })}
            />
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Tela Final & Redirecionamento
            </h3>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Título final
              </label>
              <input
                type="text"
                value={settings.ending.title}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    ending: { ...settings.ending, title: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Mensagem final
              </label>
              <textarea
                rows={3}
                value={settings.ending.description}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    ending: { ...settings.ending, description: e.target.value },
                  })
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <ImageUploadField
              quizId={quizId}
              label="Imagem ou vídeo da tela final"
              value={settings.ending.imageUrl}
              allowVideo
              onChange={(url) =>
                onChangeSettings({
                  ...settings,
                  ending: { ...settings.ending, imageUrl: url },
                })
              }
            />
            <ColumnBlocksEditor
              quizId={quizId}
              blocks={settings.ending.columnBlocks ?? []}
              order={getEndingContentOrder(settings.ending)}
              baseItems={[{ key: "image", label: "Imagem" }, { key: "title", label: "Título" }, { key: "description", label: "Descrição" }]}
              onChange={(columnBlocks, contentOrder) => onChangeSettings({
                ...settings,
                ending: { ...settings.ending, columnBlocks, contentOrder },
              })}
            />

            <div className="pt-3 border-t border-slate-100 space-y-3">
              <h4 className="text-xs font-semibold text-slate-800">
                Destino após conclusão (Checkout, WhatsApp, Hotmart...)
              </h4>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  URL de destino externa
                </label>
                <input
                  type="url"
                  value={settings.ending.redirectUrl}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      ending: { ...settings.ending, redirectUrl: e.target.value },
                    })
                  }
                  placeholder="https://pay.hotmart.com/... ou https://wa.me/..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
              </div>

              <p className="rounded-lg bg-blue-50 p-3 text-xs leading-5 text-blue-800">
                Para mostrar o botão, informe uma URL completa (http:// ou
                https://) e ative a opção do botão. Para redirecionar
                automaticamente, ative essa opção também. Depois, clique em
                Publicar/Atualizar publicação. O redirecionamento automático
                não ocorre na pré-visualização.
              </p>

              <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 cursor-pointer">
                <span className="text-xs font-medium text-slate-800">
                  Redirecionar automaticamente após concluir
                </span>
                <input
                  type="checkbox"
                  checked={settings.ending.autoRedirect}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      ending: {
                        ...settings.ending,
                        autoRedirect: e.target.checked,
                      },
                    })
                  }
                  className="h-4 w-4 rounded accent-blue-600"
                />
              </label>

              {settings.ending.autoRedirect && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tempo de espera (segundos)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={settings.ending.redirectDelaySeconds}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        ending: {
                          ...settings.ending,
                          redirectDelaySeconds: Math.max(
                            0,
                            Number(e.target.value) || 0
                          ),
                        },
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              )}

              <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 cursor-pointer">
                <span className="text-xs font-medium text-slate-800">
                  Exibir botão com link externo
                </span>
                <input
                  type="checkbox"
                  checked={settings.ending.showButton}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      ending: { ...settings.ending, showButton: e.target.checked },
                    })
                  }
                  className="h-4 w-4 rounded accent-blue-600"
                />
              </label>

              {settings.ending.showButton && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Texto do botão final
                  </label>
                  <input
                    type="text"
                    value={settings.ending.buttonText}
                    onChange={(e) =>
                      onChangeSettings({
                        ...settings,
                        ending: { ...settings.ending, buttonText: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              )}
            </div>
          </div>
        ) : selection.kind === "report" ? (
          <div className="space-y-4">
            <HideContentCardControl
              checked={settings.report.hideContentCard ?? false}
              onChange={(hideContentCard) => onChangeSettings({
                ...settings,
                report: { ...settings.report, hideContentCard },
              })}
            />
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Relatório personalizado
            </h3>
            <p className="text-xs leading-5 text-slate-500">
              A pontuação soma os pontos das alternativas escolhidas e as notas
              das perguntas de avaliação. A faixa correspondente aparece ao
              participante e fica salva no painel.
            </p>
            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 cursor-pointer">
              <span className="text-xs font-medium text-slate-800">
                Exibir relatório ao concluir
              </span>
              <input
                type="checkbox"
                checked={settings.report.enabled}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    report: {
                      ...settings.report,
                      enabled: e.target.checked,
                      categories:
                        e.target.checked && settings.report.categories.length === 0
                          ? [
                              {
                                id: crypto.randomUUID(),
                                name: "Resultado",
                                minScore: -9999,
                                maxScore: 9999,
                                title: "Seu resultado",
                                summary: "Escreva aqui o que esse resultado significa.",
                                recommendations: "Adicione recomendações personalizadas.",
                              },
                            ]
                          : settings.report.categories,
                    },
                  })
                }
                className="h-4 w-4 rounded accent-blue-600"
              />
            </label>

            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                Faixas de pontuação
              </span>
              <button
                type="button"
                onClick={() =>
                  onChangeSettings({
                    ...settings,
                    report: {
                      ...settings.report,
                      categories: [
                        ...settings.report.categories,
                        {
                          id: crypto.randomUUID(),
                          name: `Categoria ${settings.report.categories.length + 1}`,
                          minScore: 0,
                          maxScore: 0,
                          title: "Seu resultado",
                          summary: "",
                          recommendations: "",
                        },
                      ],
                    },
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2 py-1 text-[11px] font-medium text-white hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
                Adicionar faixa
              </button>
            </div>
            <p className="text-[11px] leading-4 text-slate-500">
              Use intervalos inteiros sem sobreposição. Configure os pontos nas
              alternativas de cada pergunta.
            </p>

            {settings.report.categories.length === 0 && (
              <p className="rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-500">
                Adicione ao menos uma faixa para definir os resultados possíveis.
              </p>
            )}

            {settings.report.categories.map((category, index) => (
              <div
                key={category.id}
                className="space-y-2.5 rounded-xl border border-slate-200 p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Faixa {index + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeSettings({
                        ...settings,
                        report: {
                          ...settings.report,
                          categories: settings.report.categories.filter(
                            (item) => item.id !== category.id
                          ),
                        },
                      })
                    }
                    className="rounded-md p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Remover faixa"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[11px] font-medium text-slate-600">
                    Nome
                    <input
                      type="text"
                      value={category.name}
                      onChange={(e) =>
                        updateReportCategory(category.id, { name: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                  </label>
                  <label className="text-[11px] font-medium text-slate-600">
                    Mínimo
                    <input
                      type="number"
                      value={category.minScore}
                      onChange={(e) =>
                        updateReportCategory(category.id, {
                          minScore: Math.trunc(Number(e.target.value) || 0),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                  </label>
                  <label className="text-[11px] font-medium text-slate-600">
                    Máximo
                    <input
                      type="number"
                      value={category.maxScore}
                      onChange={(e) =>
                        updateReportCategory(category.id, {
                          maxScore: Math.trunc(Number(e.target.value) || 0),
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                    />
                  </label>
                </div>
                <label className="block text-[11px] font-medium text-slate-600">
                  Título do resultado
                  <input
                    type="text"
                    value={category.title}
                    onChange={(e) =>
                      updateReportCategory(category.id, { title: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                </label>
                <label className="block text-[11px] font-medium text-slate-600">
                  Resumo personalizado
                  <textarea
                    rows={2}
                    value={category.summary}
                    onChange={(e) =>
                      updateReportCategory(category.id, { summary: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                </label>
                <label className="block text-[11px] font-medium text-slate-600">
                  Recomendações
                  <textarea
                    rows={2}
                    value={category.recommendations}
                    onChange={(e) =>
                      updateReportCategory(category.id, {
                        recommendations: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                  />
                </label>
              </div>
            ))}
          </div>
        ) : selection.kind === "settings" ? (
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Comportamento, URL e LGPD
            </h3>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Slug público (/q/{slug})
              </label>
              <input
                type="text"
                value={slug}
                onChange={(e) => onSlugChange(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-mono"
              />
            </div>

            <label className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-3 cursor-pointer">
              <div>
                <p className="text-xs font-semibold text-slate-800">
                  Avançar automaticamente após selecionar uma resposta
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Executa transição suave e vai para a próxima pergunta ao clicar.
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.autoAdvance}
                onChange={(e) =>
                  onChangeSettings({ ...settings, autoAdvance: e.target.checked })
                }
                className="h-4 w-4 mt-0.5 rounded accent-blue-600"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 cursor-pointer">
              <span className="text-xs font-medium text-slate-800">
                Permitir voltar para perguntas anteriores
              </span>
              <input
                type="checkbox"
                checked={settings.allowBackNavigation}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    allowBackNavigation: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded accent-blue-600"
              />
            </label>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Tempo para considerar abandono (minutos)
              </label>
              <input
                type="number"
                min={1}
                max={1440}
                value={settings.inactivityTimeoutMinutes}
                onChange={(e) =>
                  onChangeSettings({
                    ...settings,
                    inactivityTimeoutMinutes: Math.max(
                      1,
                      Number(e.target.value) || 30
                    ),
                  })
                }
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <div className="pt-3 border-t border-slate-100 space-y-3">
              <h4 className="text-xs font-semibold text-slate-800">
                LGPD e Privacidade
              </h4>

              <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 cursor-pointer">
                <span className="text-xs font-medium text-slate-800">
                  Exibir aviso de privacidade e consentimento
                </span>
                <input
                  type="checkbox"
                  checked={settings.privacy.enabled}
                  onChange={(e) =>
                    onChangeSettings({
                      ...settings,
                      privacy: { ...settings.privacy, enabled: e.target.checked },
                    })
                  }
                  className="h-4 w-4 rounded accent-blue-600"
                />
              </label>

              {settings.privacy.enabled && (
                <>
                  <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 cursor-pointer">
                    <span className="text-xs font-medium text-slate-800">
                      Exigir aceite explícito antes de iniciar
                    </span>
                    <input
                      type="checkbox"
                      checked={settings.privacy.requireConsent}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          privacy: {
                            ...settings.privacy,
                            requireConsent: e.target.checked,
                          },
                        })
                      }
                      className="h-4 w-4 rounded accent-blue-600"
                    />
                  </label>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Texto de consentimento
                    </label>
                    <textarea
                      rows={3}
                      value={settings.privacy.consentText}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          privacy: {
                            ...settings.privacy,
                            consentText: e.target.value,
                          },
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      URL da política de privacidade (opcional)
                    </label>
                    <input
                      type="url"
                      value={settings.privacy.privacyPolicyUrl}
                      onChange={(e) =>
                        onChangeSettings({
                          ...settings,
                          privacy: {
                            ...settings.privacy,
                            privacyPolicyUrl: e.target.value,
                          },
                        })
                      }
                      placeholder="https://seusite.com/privacidade"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
                    />
                  </div>
                </>
              )}
            </div>

          </div>
        ) : selectedBreakdown ? (
          <BreakdownProperties
            quizId={quizId}
            questions={questions}
            settings={settings}
            screen={selectedBreakdown}
            onChangeSettings={onChangeSettings}
          />
        ) : selectedQuestion ? (
          <QuestionProperties
            quizId={quizId}
            question={selectedQuestion}
            questions={questions}
            flowMode={flowMode}
            onChange={(updater) => onUpdateQuestion(selectedQuestion.id, updater)}
          />
        ) : (
          <p className="text-xs text-slate-500">
            Selecione uma pergunta ou tela à esquerda para editar suas propriedades.
          </p>
        )}
      </div>
      </>
      )}
    </aside>
  );
}

function BreakdownProperties({
  quizId,
  questions,
  settings,
  screen,
  onChangeSettings,
}: {
  quizId: string;
  questions: QuizQuestion[];
  settings: QuizSettingsConfig;
  screen: QuizBreakdownScreen;
  onChangeSettings: (settings: QuizSettingsConfig) => void;
}) {
  function updateScreen(patch: Partial<QuizBreakdownScreen>) {
    onChangeSettings({
      ...settings,
      breakdowns: settings.breakdowns.map((item) =>
        item.id === screen.id ? { ...item, ...patch } : item
      ),
    });
  }

  function moveContent(key: string, direction: -1 | 1) {
    const order = getBreakdownContentOrder(screen);
    const index = order.indexOf(key);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    updateScreen({ contentOrder: order });
  }

  function addExtraText() {
    const id = crypto.randomUUID();
    updateScreen({
      extraTexts: [...(screen.extraTexts ?? []), { id, text: "" }],
      contentOrder: [...getBreakdownContentOrder(screen), `text:${id}`],
    });
  }

  return (
    <div className="space-y-4">
      <HideContentCardControl
        checked={screen.hideContentCard ?? false}
        onChange={(hideContentCard) => updateScreen({ hideContentCard })}
      />

      <div>
        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <Info className="h-3.5 w-3.5" />
          Breaking down
        </h3>
        <p className="mt-1 text-[11px] leading-4 text-slate-500">
          Escolha após qual pergunta ela aparece. No fluxo avançado, arraste o
          cartão para qualquer posição no canvas.
        </p>
      </div>

      <RichTextEditor
        key={`breakdown-title-${screen.id}`}
        label="Título"
        value={screen.titleHtml ?? screen.title}
        placeholder="Título da informação"
        minHeight="min-h-20"
        onChange={(titleHtml, title) => updateScreen({ title, titleHtml })}
      />

      <RichTextEditor
        key={`breakdown-description-${screen.id}`}
        label="Texto"
        value={screen.descriptionHtml ?? screen.description}
        placeholder="Escreva a informação que deseja mostrar..."
        minHeight="min-h-20"
        defaultCollapsed
        onChange={(descriptionHtml, description) =>
          updateScreen({ description, descriptionHtml })
        }
      />

      <ImageUploadField
        quizId={quizId}
        label="Imagem ou vídeo (opcional)"
        value={screen.imageUrl}
        allowVideo
        onChange={(imageUrl) => updateScreen({ imageUrl })}
      />

      <div className="space-y-2 rounded-xl border border-slate-200 p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-slate-700">Ordem do conteúdo</span>
            <HelpHint text="Reordene a imagem e adicione caixas de texto onde quiser." />
          </div>
          <button type="button" onClick={addExtraText} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-2 text-[11px] font-medium text-white hover:bg-slate-700">
            <Plus className="h-3.5 w-3.5" /> Caixa de texto
          </button>
        </div>
        {getBreakdownContentOrder(screen).map((key, index, order) => {
          const label = key === "image"
            ? "Imagem"
            : key === "description"
              ? "Texto principal"
              : key.startsWith("columns:")
                ? `Bloco em colunas ${(screen.columnBlocks ?? []).findIndex((item) => `columns:${item.id}` === key) + 1}`
              : `Texto extra ${((screen.extraTexts ?? []).findIndex((item) => `text:${item.id}` === key)) + 1}`;
          const extraId = key.startsWith("text:") ? key.slice(5) : null;
          const extraText = extraId ? screen.extraTexts?.find((item) => item.id === extraId) : null;
          return (
            <div key={key} className="rounded-lg bg-slate-50 p-2">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-600">{label}</span>
                <div className="flex gap-1">
                  <button type="button" aria-label={`Mover ${label} para cima`} disabled={index === 0} onClick={() => moveContent(key, -1)} className="rounded p-1 text-slate-500 hover:bg-white disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button type="button" aria-label={`Mover ${label} para baixo`} disabled={index === order.length - 1} onClick={() => moveContent(key, 1)} className="rounded p-1 text-slate-500 hover:bg-white disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                  {extraId && <button type="button" aria-label={`Remover ${label}`} onClick={() => updateScreen({ extraTexts: (screen.extraTexts ?? []).filter((item) => item.id !== extraId), contentOrder: order.filter((item) => item !== key) })} className="rounded p-1 text-rose-500 hover:bg-white"><Trash2 className="h-3.5 w-3.5" /></button>}
                </div>
              </div>
              {extraText && (
                <RichTextEditor
                  key={`breakdown-extra-${screen.id}-${extraText.id}`}
                  label={label}
                  value={extraText.html ?? extraText.text}
                  placeholder="Digite o texto aqui..."
                  minHeight="min-h-16"
                  onChange={(html, text) => updateScreen({ extraTexts: (screen.extraTexts ?? []).map((item) => item.id === extraId ? { ...item, text, html } : item) })}
                />
              )}
            </div>
          );
        })}
      </div>

      <ColumnBlocksEditor
        quizId={quizId}
        blocks={screen.columnBlocks ?? []}
        order={getBreakdownContentOrder(screen)}
        baseItems={[]}
        showOrder={false}
        onChange={(columnBlocks, contentOrder) => updateScreen({ columnBlocks, contentOrder })}
      />

      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
        <input
          type="checkbox"
          checked={screen.showLoadingIndicator ?? false}
          onChange={(event) => updateScreen({ showLoadingIndicator: event.target.checked })}
          className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-slate-900"
        />
        <span>
          <span className="block text-xs font-medium text-slate-700">Mostrar carregamento antes das informações</span>
          <span className="mt-1 block text-[11px] leading-4 text-slate-500">O título aparece primeiro. Imagem, texto extra e botão aparecem quando chegar a 100%.</span>
        </span>
      </label>

      {screen.showLoadingIndicator && (
        <div className="space-y-3">
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3">
            <input
              type="checkbox"
              checked={screen.showProgressBar ?? true}
              onChange={(event) => updateScreen({ showProgressBar: event.target.checked })}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-slate-900"
            />
            <span>
              <span className="block text-xs font-medium text-slate-700">Manter barra de progresso após 100%</span>
              <span className="mt-1 block text-[11px] leading-4 text-slate-500">Marcado: gráfico e barra ficam visíveis em 100%. Desmarcado: eles somem quando o carregamento termina.</span>
            </span>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-slate-700">Duração do carregamento (segundos)</span>
            <input
              type="number"
              min={1}
              max={120}
              step={1}
              value={screen.loadingDurationSeconds ?? 5}
              onChange={(event) => updateScreen({ loadingDurationSeconds: Math.min(120, Math.max(1, Number(event.target.value) || 1)) })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
            />
          </label>
        </div>
      )}

      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-700">
          Texto do botão
        </span>
        <input
          type="text"
          value={screen.buttonText}
          onChange={(event) => updateScreen({ buttonText: event.target.value })}
          placeholder="Continuar"
          className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs"
        />
      </label>

      <label className="block">
        <span className="mb-1 block text-xs font-medium text-slate-700">
          Posição no quiz
        </span>
        <select
          value={screen.afterQuestionId ?? ""}
          onChange={(event) =>
            updateScreen({ afterQuestionId: event.target.value || null })
          }
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
        >
          <option value="">Antes da primeira pergunta</option>
          {questions.map((question, index) => (
            <option key={question.id} value={question.id}>
              Após pergunta {index + 1}: {question.title || "Sem título"}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

function QuestionProperties({
  quizId,
  question,
  questions,
  flowMode,
  onChange,
}: {
  quizId: string;
  question: QuizQuestion;
  questions: QuizQuestion[];
  flowMode: boolean;
  onChange: (updater: (q: QuizQuestion) => QuizQuestion) => void;
}) {
  const meta = QUESTION_TYPE_META[question.type];
  const [showFloatingHelp, setShowFloatingHelp] = React.useState(false);

  function moveQuestionContent(key: string, direction: -1 | 1) {
    const order = getQuestionContentOrder(question);
    const index = order.indexOf(key);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target], order[index]];
    onChange((prev) => ({
      ...prev,
      appearance_config: { ...prev.appearance_config, contentOrder: order },
    }));
  }

  function addQuestionText() {
    const id = crypto.randomUUID();
    onChange((prev) => ({
      ...prev,
      appearance_config: {
        ...prev.appearance_config,
        extraTexts: [...(prev.appearance_config.extraTexts ?? []), { id, text: "" }],
        contentOrder: [...getQuestionContentOrder(prev), `text:${id}`],
      },
    }));
  }

  function handleTypeChange(nextType: QuestionType) {
    const nextMeta = QUESTION_TYPE_META[nextType];
    onChange((prev) => {
      let nextOptions = prev.options;
      if (nextMeta.hasOptions && nextOptions.length === 0) {
        nextOptions = [
          {
            id: crypto.randomUUID(),
            question_id: prev.id,
            position: 0,
            label: "Opção 1",
            value: "opcao_1",
            image_url: null,
            score: 0,
            next_question_id: null,
          },
          {
            id: crypto.randomUUID(),
            question_id: prev.id,
            position: 1,
            label: "Opção 2",
            value: "opcao_2",
            image_url: null,
            score: 0,
            next_question_id: null,
          },
        ];
      }
      return {
        ...prev,
        type: nextType,
        options: nextOptions,
      };
    });
  }

  function addOption() {
    onChange((prev) => {
      const idx = prev.options.length + 1;
      const newOpt: QuizOption = {
        id: crypto.randomUUID(),
        question_id: prev.id,
        position: prev.options.length,
        label: `Opção ${idx}`,
        value: `opcao_${idx}`,
        image_url: null,
        score: 0,
        next_question_id: null,
      };
      return { ...prev, options: [...prev.options, newOpt] };
    });
  }

  function updateOption(optId: string, patch: Partial<QuizOption>) {
    onChange((prev) => ({
      ...prev,
      options: prev.options.map((o) => (o.id === optId ? { ...o, ...patch } : o)),
    }));
  }

  function removeOption(optId: string) {
    onChange((prev) => ({
      ...prev,
      options: prev.options
        .filter((o) => o.id !== optId)
        .map((o, idx) => ({ ...o, position: idx })),
    }));
  }

  return (
    <div className="space-y-4">
      <HideContentCardControl
        checked={question.appearance_config.hideContentCard ?? false}
        onChange={(hideContentCard) => onChange((prev) => ({
          ...prev,
          appearance_config: { ...prev.appearance_config, hideContentCard },
        }))}
      />

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">
          Tipo de pergunta
        </label>
        <select
          value={question.type}
          onChange={(e) => handleTypeChange(e.target.value as QuestionType)}
          className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs bg-white"
        >
          {(Object.keys(QUESTION_TYPE_META) as QuestionType[]).map((t) => (
            <option key={t} value={t}>
              {QUESTION_TYPE_META[t].label}
            </option>
          ))}
        </select>
      </div>

      <RichTextEditor
        key={`question-title-${question.id}`}
        label="Título da pergunta"
        value={question.appearance_config.titleHtml ?? question.title}
        placeholder="Escreva a pergunta..."
        minHeight="min-h-20"
        onChange={(titleHtml, title) => onChange((prev) => ({
          ...prev,
          title,
          appearance_config: { ...prev.appearance_config, titleHtml },
        }))}
      />

      <RichTextEditor
        key={`question-description-${question.id}`}
        label="Descrição (opcional)"
        value={question.appearance_config.descriptionHtml ?? question.description ?? ""}
        placeholder="Instruções extras para o participante"
        minHeight="min-h-20"
        defaultCollapsed
        onChange={(descriptionHtml, description) => onChange((prev) => ({
          ...prev,
          description: description || null,
          appearance_config: { ...prev.appearance_config, descriptionHtml },
        }))}
      />

      <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-3">
        <label className="block text-xs font-medium text-slate-700 mb-1">
          Variável desta resposta (opcional)
        </label>
        <input
          type="text"
          value={question.appearance_config.answerVariable ?? ""}
          onChange={(event) => {
            const variable = event.target.value
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9_]/g, "")
              .replace(/^[^a-z]+/, "");
            onChange((prev) => ({
              ...prev,
              appearance_config: {
                ...prev.appearance_config,
                answerVariable: variable || undefined,
              },
            }));
          }}
          placeholder="ex.: elo"
          className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
        />
        <p className="mt-1.5 text-[10px] leading-4 text-slate-500">
          Use letras, números e _. Depois insira <code>{"{{elo}}"}</code> em perguntas, descrições, explicações ou no resultado final.
        </p>
      </div>

      <label className="flex items-center justify-between rounded-xl border border-slate-200 p-3 cursor-pointer">
        <span className="text-xs font-medium text-slate-800">
          Resposta obrigatória
        </span>
        <input
          type="checkbox"
          checked={question.required}
          onChange={(e) =>
            onChange((prev) => ({ ...prev, required: e.target.checked }))
          }
          className="h-4 w-4 rounded accent-blue-600"
        />
      </label>

      {flowMode && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor={`floating-question-${question.id}`}
                  className="text-xs font-medium text-slate-800"
                >
                  Pergunta flutuante
                </label>
                <button
                  type="button"
                  aria-label="Ajuda sobre pergunta flutuante"
                  aria-expanded={showFloatingHelp}
                  aria-controls={`floating-question-help-${question.id}`}
                  title="Ajuda sobre pergunta flutuante"
                  onClick={() =>
                    setShowFloatingHelp((showHelp) => !showHelp)
                  }
                  className="inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-white/70 hover:text-slate-700"
                >
                  <CircleHelp className="h-3.5 w-3.5" />
                </button>
              </div>
              {showFloatingHelp && (
                <p
                  id={`floating-question-help-${question.id}`}
                  role="note"
                  className="mt-1 text-[11px] leading-4 text-slate-500"
                >
                  Fica fora da ordem padrão e só aparece quando uma resposta
                  aponta para ela.
                </p>
              )}
            </div>
            <input
              id={`floating-question-${question.id}`}
              type="checkbox"
              checked={question.appearance_config.flowDetached ?? false}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  appearance_config: {
                    ...prev.appearance_config,
                    flowDetached: e.target.checked,
                  },
                }))
              }
              className="mt-0.5 h-4 w-4 shrink-0 rounded accent-blue-600"
            />
          </div>
        </div>
      )}

      <ImageUploadField
        quizId={quizId}
        label="Imagem ou vídeo da pergunta (opcional)"
        value={question.media_url}
        allowVideo
        onChange={(url) => onChange((prev) => ({ ...prev, media_url: url }))}
      />
      <div className="space-y-2 rounded-xl border border-slate-200 p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-medium text-slate-700">Ordem do conteúdo</span>
            <HelpHint text="Reordene a imagem e adicione caixas de texto onde quiser. Você também pode mover o título, a descrição e as alternativas." />
          </div>
          <button type="button" onClick={addQuestionText} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-2 text-[11px] font-medium text-white hover:bg-slate-700">
            <Plus className="h-3.5 w-3.5" /> Caixa de texto
          </button>
        </div>
        {getQuestionContentOrder(question).map((key, index, order) => {
          const extraId = key.startsWith("text:") ? key.slice(5) : null;
          const extraText = extraId ? question.appearance_config.extraTexts?.find((item) => item.id === extraId) : null;
          const label = key === "image" ? "Imagem" : key === "title" ? "Título" : key === "description" ? "Descrição" : key === "answers" ? "Alternativas / resposta" : `Texto extra ${(question.appearance_config.extraTexts ?? []).findIndex((item) => `text:${item.id}` === key) + 1}`;
          return (
            <div key={key} className="rounded-lg bg-slate-50 p-2">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-600">{label}</span>
                <div className="flex gap-1">
                  <button type="button" aria-label={`Mover ${label} para cima`} disabled={index === 0} onClick={() => moveQuestionContent(key, -1)} className="rounded p-1 text-slate-500 hover:bg-white disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button type="button" aria-label={`Mover ${label} para baixo`} disabled={index === order.length - 1} onClick={() => moveQuestionContent(key, 1)} className="rounded p-1 text-slate-500 hover:bg-white disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
                  {extraId && <button type="button" aria-label={`Remover ${label}`} onClick={() => onChange((prev) => ({ ...prev, appearance_config: { ...prev.appearance_config, extraTexts: (prev.appearance_config.extraTexts ?? []).filter((item) => item.id !== extraId), contentOrder: order.filter((item) => item !== key) } }))} className="rounded p-1 text-rose-500 hover:bg-white"><Trash2 className="h-3.5 w-3.5" /></button>}
                </div>
              </div>
              {extraText && (
                <RichTextEditor
                  key={`question-extra-${question.id}-${extraText.id}`}
                  label={label}
                  value={extraText.html ?? extraText.text}
                  placeholder="Digite o texto aqui..."
                  minHeight="min-h-16"
                  onChange={(html, text) => onChange((prev) => ({ ...prev, appearance_config: { ...prev.appearance_config, extraTexts: (prev.appearance_config.extraTexts ?? []).map((item) => item.id === extraId ? { ...item, text, html } : item) } }))}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Alternativas */}
      {meta.hasOptions && (
        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Alternativas ({question.options.length})
            </span>
            <button
              type="button"
              onClick={addOption}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2 py-1 text-[11px] font-medium text-white hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              Adicionar
            </button>
          </div>

          <div className="space-y-2">
            {question.options.map((opt, idx) => (
              <details
                key={opt.id}
                className="rounded-xl border border-slate-200 bg-slate-50"
              >
                <summary className="cursor-pointer px-2.5 py-2 text-xs font-medium text-slate-700">
                  {idx + 1}. {opt.label || "Nova alternativa"}
                </summary>
                <div className="space-y-2 border-t border-slate-200 p-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-400 w-4">
                    {idx + 1}.
                  </span>
                  <input
                    type="text"
                    value={opt.label}
                    onChange={(e) =>
                      updateOption(opt.id, {
                        label: e.target.value,
                        value: e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "_"),
                      })
                    }
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                  {question.options.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeOption(opt.id)}
                      className="rounded-md p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="Remover alternativa"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {question.type === "image_choice" && (
                  <ImageUploadField
                    quizId={quizId}
                    label="Imagem da alternativa"
                    value={opt.image_url}
                    onChange={(url) => updateOption(opt.id, { image_url: url })}
                  />
                )}
                <label className="block text-[11px] font-medium text-slate-600">
                  Pontos para o relatório
                  <input
                    type="number"
                    step={1}
                    value={opt.score}
                    onChange={(e) =>
                      updateOption(opt.id, {
                        score: Math.trunc(Number(e.target.value) || 0),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  />
                </label>
                {question.type !== "multiple_choice" && (
                  <label className="block text-[11px] font-medium text-slate-600">
                    Próxima pergunta para esta resposta
                    <select
                      value={opt.next_question_id ?? ""}
                      onChange={(e) =>
                        updateOption(opt.id, {
                          next_question_id: e.target.value || null,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="">Seguir ordem padrão</option>
                      {questions
                        .filter(
                          (target) =>
                            target.id !== question.id &&
                            !wouldCreateFlowCycle(
                              questions,
                              question.id,
                              target.id
                            )
                        )
                        .map((target) => (
                          <option key={target.id} value={target.id}>
                            {target.position + 1}. {target.title}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                </div>
              </details>
            ))}
          </div>
        </div>
      )}

      {/* Validação */}
      <div className="pt-2 border-t border-slate-100 space-y-2.5">
        <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
          Validação e Aparência
        </span>

        {(question.type === "short_text" ||
          question.type === "long_text" ||
          question.type === "name" ||
          question.type === "email" ||
          question.type === "phone" ||
          question.type === "number") && (
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Placeholder do campo
            </label>
            <input
              type="text"
              value={question.validation_config.placeholder ?? ""}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  validation_config: {
                    ...prev.validation_config,
                    placeholder: e.target.value || undefined,
                  },
                }))
              }
              placeholder="Digite sua resposta..."
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            />
          </div>
        )}

        {question.type === "rating" && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Escala máxima
              </label>
              <select
                value={question.validation_config.ratingMax ?? 5}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    validation_config: {
                      ...prev.validation_config,
                      ratingMax: Number(e.target.value),
                    },
                  }))
                }
                className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white"
              >
                <option value={5}>1 a 5</option>
                <option value={10}>1 a 10</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Rótulo máximo
              </label>
              <input
                type="text"
                value={question.validation_config.ratingLabelHigh ?? ""}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    validation_config: {
                      ...prev.validation_config,
                      ratingLabelHigh: e.target.value || undefined,
                    },
                  }))
                }
                placeholder="Excelente"
                className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
              />
            </div>
          </div>
        )}

        {question.type === "number" && (
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Valor mínimo
              </label>
              <input
                type="number"
                value={question.validation_config.min ?? ""}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    validation_config: {
                      ...prev.validation_config,
                      min:
                        e.target.value === ""
                          ? undefined
                          : Number(e.target.value),
                    },
                  }))
                }
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Valor máximo
              </label>
              <input
                type="number"
                value={question.validation_config.max ?? ""}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    validation_config: {
                      ...prev.validation_config,
                      max:
                        e.target.value === ""
                          ? undefined
                          : Number(e.target.value),
                    },
                  }))
                }
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>
        )}

        {meta.supportsAutoAdvance && (
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Comportamento após resposta
            </label>
            <select
              value={question.behavior_config.autoAdvanceOverride ?? "inherit"}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  behavior_config: {
                    ...prev.behavior_config,
                    autoAdvanceOverride: e.target.value as
                      | "inherit"
                      | "always"
                      | "never",
                  },
                }))
              }
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white"
            >
              <option value="inherit">Seguir padrão do quiz</option>
              <option value="always">Sempre avançar automaticamente</option>
              <option value="never">Exigir clique em Continuar</option>
            </select>
          </div>
        )}

        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Texto do botão continuar (opcional)
          </label>
          <input
            type="text"
            value={question.appearance_config.buttonText ?? ""}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                appearance_config: {
                  ...prev.appearance_config,
                  buttonText: e.target.value || undefined,
                },
              }))
            }
            placeholder="Continuar"
            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
          />
        </div>
      </div>
    </div>
  );
}
