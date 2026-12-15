"use client";

import * as React from "react";
import { Upload, Trash2, ArrowUp, ArrowDown, CircleHelp, ChevronDown, ChevronUp, SlidersHorizontal } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { QuizMedia } from "@/components/media/QuizMedia";
import { parseQuizMedia, parseQuizMediaAsset, serializeQuizMedia, serializeQuizMediaAsset } from "@/lib/quiz/media";

const MAX_VIDEO_SIZE = 20 * 1024 * 1024;
const VIDEO_TYPES = ["video/mp4", "video/webm"];

export function ImageUploadField({
  quizId,
  label,
  value,
  onChange,
  allowVideo = false,
  collapsible = false,
  showLabel = true,
}: {
  quizId: string;
  label: string;
  value: string | null | undefined;
  onChange: (url: string | null) => void;
  allowVideo?: boolean;
  collapsible?: boolean;
  showLabel?: boolean;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const intervalId = React.useId();
  const sizeControlsId = React.useId();
  const widthRangeId = React.useId();
  const heightRangeId = React.useId();
  const [uploading, setUploading] = React.useState(false);
  const [collapsed, setCollapsed] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [carouselEnabled, setCarouselEnabled] = React.useState(false);
  const [localImages, setLocalImages] = React.useState<string[]>([]);
  const imagesRef = React.useRef<string[]>([]);
  const [playMode, setPlayMode] = React.useState<"manual" | "automatic">("manual");
  const [intervalSeconds, setIntervalSeconds] = React.useState(5);
  const [localDirection, setLocalDirection] = React.useState<"horizontal" | "vertical">("horizontal");
  const [localWidth, setLocalWidth] = React.useState<number | null>(null);
  const [localHeight, setLocalHeight] = React.useState<number | null>(null);
  const [sizeControlsOpen, setSizeControlsOpen] = React.useState(false);
  const parsedCarousel = value ? parseQuizMedia(value) : null;
  const parsedAsset = value ? parseQuizMediaAsset(value) : null;
  const collapsedPreviewUrl = parsedCarousel?.images[0] ?? parsedAsset?.url ?? value ?? "";
  const collapsedPreviewIsVideo = collapsedPreviewUrl ? /\.(mp4|webm)(?:$|[?#])/i.test(collapsedPreviewUrl) : false;
  const carouselMode = Boolean(parsedCarousel) || carouselEnabled;
  const images = parsedCarousel?.images ?? (value ? [parsedAsset?.url ?? value] : localImages);
  const activePlayMode = parsedCarousel?.mode ?? playMode;
  const activeIntervalSeconds = parsedCarousel?.intervalSeconds ?? intervalSeconds;
  const activeDirection = parsedCarousel?.direction ?? parsedAsset?.direction ?? localDirection;
  const activeWidth = parsedCarousel ? parsedCarousel.width ?? null : parsedAsset ? parsedAsset.width ?? null : localWidth;
  const activeHeight = parsedCarousel ? parsedCarousel.height ?? null : parsedAsset ? parsedAsset.height ?? null : localHeight;

  function commitImages(next: string[], mode = playMode, seconds = intervalSeconds) {
    imagesRef.current = next;
    setLocalImages(next);
    onChange(next.length === 0 ? null : next.length === 1 && !carouselMode
      ? serializeQuizMediaAsset(next[0], activeDirection, activeWidth, activeHeight)
      : serializeQuizMedia({ kind: "carousel", images: next, mode, intervalSeconds: seconds, direction: activeDirection, width: activeWidth, height: activeHeight }));
  }

  function updateDimensions(width: number | null, height: number | null) {
    setLocalWidth(width);
    setLocalHeight(height);
    if (parsedCarousel) onChange(serializeQuizMedia({ ...parsedCarousel, width, height }));
    else if (parsedAsset) onChange(serializeQuizMediaAsset(parsedAsset.url, activeDirection, width, height));
    else if (value) onChange(serializeQuizMediaAsset(value, activeDirection, width, height));
  }

  function moveImage(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    commitImages(next);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    await uploadFiles(files);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function uploadFiles(files: File[]) {
    const addToCarousel = carouselMode || files.length > 1;
    const initialImages = carouselMode ? images : [];
    if (addToCarousel && files.length > 10 - initialImages.length) {
      setError(`Selecione no máximo ${Math.max(0, 10 - initialImages.length)} imagem(ns) para completar o carrossel.`);
      return;
    }
    imagesRef.current = initialImages;
    for (const file of files) await uploadFile(file, addToCarousel);
  }

  async function uploadFile(file: File, addToCarousel = false) {
    const isVideo = file.type.startsWith("video/");
    const currentImages = imagesRef.current;
    if (addToCarousel && currentImages.length >= 10) {
      setError("O carrossel pode ter no máximo 10 imagens.");
      return;
    }
    if (isVideo && addToCarousel) {
      setError("O carrossel aceita apenas imagens.");
      return;
    }
    if (isVideo && (!allowVideo || !VIDEO_TYPES.includes(file.type))) {
      setError("Use um vídeo MP4 ou WebM nos campos de mídia compatíveis.");
      return;
    }
    if (!isVideo && !file.type.startsWith("image/")) {
      setError("Selecione uma imagem ou um vídeo MP4/WebM.");
      return;
    }
    if (isVideo && file.size > MAX_VIDEO_SIZE) {
      setError("O vídeo deve ter no máximo 20 MB.");
      return;
    }

    setError(null);
    setUploading(true);
    try {
      if (isVideo) {
        const response = await fetch(`/api/quizzes/${quizId}/upload/video`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contentType: file.type, size: file.size }),
        });
        const data = await response.json();
        if (!response.ok) {
          setError(data.error ?? "Falha ao preparar o envio do vídeo.");
          return;
        }

        const supabase = createClient();
        const { error: uploadError } = await supabase.storage
          .from("quiz-assets")
          .uploadToSignedUrl(data.path, data.token, file, {
            contentType: file.type,
            cacheControl: "3600",
            upsert: false,
          });
        if (uploadError) {
          setError(uploadError.message);
          return;
        }
        if (addToCarousel) commitImages([...currentImages, data.url]);
        else onChange(serializeQuizMediaAsset(data.url, activeDirection, activeWidth, activeHeight));
        return;
      }

      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/quizzes/${quizId}/upload`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Falha ao enviar imagem");
        return;
      }
      if (addToCarousel) commitImages([...currentImages, data.url]);
      else onChange(serializeQuizMediaAsset(data.url, activeDirection, activeWidth, activeHeight));
    } catch {
      setError("Erro ao enviar arquivo de mídia.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div
      className="space-y-2 rounded-lg"
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const files = Array.from(event.dataTransfer.files);
        if (files.length) void uploadFiles(files);
      }}
    >
      <div className={`flex items-center gap-2 ${showLabel ? "min-h-10" : ""}`}>
        {showLabel && <span className="min-w-0 flex-1 text-xs font-medium text-slate-700">{label}</span>}
        {collapsible && collapsed && value && (
          <span className="block h-8 w-10 shrink-0 overflow-hidden rounded-md bg-slate-200">
            {collapsedPreviewIsVideo ? (
              <video src={collapsedPreviewUrl} muted playsInline preload="metadata" className="h-full w-full object-cover" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={collapsedPreviewUrl} alt={label} className="h-full w-full object-cover" />
            )}
          </span>
        )}
        {value && (!collapsible || !collapsed) && (
          <button
            type="button"
            onClick={() => { onChange(null); setCollapsed(false); }}
            className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-2 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700"
          >
            <Trash2 className="h-3 w-3" />
            Remover
          </button>
        )}
        {collapsible && value && (
          <button
            type="button"
            aria-expanded={!collapsed}
            aria-label={collapsed ? `Expandir ${label}` : `Minimizar ${label}`}
            title={collapsed ? "Expandir opções de mídia" : "Minimizar opções de mídia"}
            onClick={() => setCollapsed((current) => !current)}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-white hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
          >
            {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
        )}
      </div>
      {!collapsed && <>
      <p className="text-[10px] text-slate-400">
        {allowVideo ? "Solte uma imagem ou vídeo aqui ou use Upload" : "Solte uma imagem aqui ou use Upload"}
      </p>
      <p className="text-[11px] leading-4 text-slate-500">
        {carouselMode ? "Selecione várias imagens de uma vez; o carrossel aceita até 10." : "Você também pode selecionar várias imagens de uma vez para criar um carrossel."}
      </p>
      <label className="flex items-center gap-2 text-xs text-slate-700">
        <input type="checkbox" checked={carouselMode} onChange={(event) => {
          const enabled = event.target.checked;
          setCarouselEnabled(enabled);
          if (enabled) {
            const initial = value && !parsedCarousel ? [parsedAsset?.url ?? value] : images;
            setLocalImages(initial);
            imagesRef.current = initial;
            onChange(initial.length > 0 ? serializeQuizMedia({ kind: "carousel", images: initial, mode: activePlayMode, intervalSeconds: activeIntervalSeconds, direction: activeDirection, width: activeWidth, height: activeHeight }) : null);
          } else {
            onChange(images[0] ? serializeQuizMediaAsset(images[0], activeDirection, activeWidth, activeHeight) : null);
          }
        }} className="rounded accent-blue-600" />
        Usar carrossel (até 10 imagens)
      </label>

      <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
        Disposição da mídia
        <select value={activeDirection} onChange={(event) => {
          const direction = event.target.value as "horizontal" | "vertical";
          setLocalDirection(direction);
          if (parsedCarousel) onChange(serializeQuizMedia({ ...parsedCarousel, direction }));
          else if (parsedAsset) onChange(serializeQuizMediaAsset(parsedAsset.url, direction, activeWidth, activeHeight));
          else if (value) onChange(serializeQuizMediaAsset(value, direction, activeWidth, activeHeight));
        }} className="min-h-9 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100">
          <option value="horizontal">Horizontal</option>
          <option value="vertical">Vertical</option>
        </select>
      </label>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <button type="button" aria-expanded={sizeControlsOpen} aria-controls={sizeControlsId} onClick={() => setSizeControlsOpen((open) => !open)} className="flex min-h-10 w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-blue-300">
          <span className="inline-flex items-center gap-2"><SlidersHorizontal className="h-4 w-4 text-slate-500" /> Ajustar tamanho da mídia</span>
          <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${sizeControlsOpen ? "rotate-180" : ""}`} />
        </button>
        {sizeControlsOpen && <div id={sizeControlsId} className="space-y-4 border-t border-slate-200 p-3">
          <div className="text-xs text-slate-700">
            <div className="mb-1 flex items-center justify-between gap-2"><label htmlFor={widthRangeId}>Largura</label><span className="font-medium tabular-nums text-slate-900">{activeWidth === null ? "Automática" : `${activeWidth} px`}</span></div>
            <input id={widthRangeId} type="range" min={120} max={1600} step={10} value={activeWidth ?? 600} aria-label="Largura da mídia" onChange={(event) => updateDimensions(Number(event.target.value), activeHeight)} className="h-8 w-full cursor-pointer" style={{ accentColor: "var(--accent)" }} />
            <button type="button" disabled={activeWidth === null} onClick={() => updateDimensions(null, activeHeight)} className="text-[11px] text-blue-700 underline underline-offset-2 disabled:text-slate-400 disabled:no-underline">Usar largura automática</button>
          </div>
          <div className="text-xs text-slate-700">
            <div className="mb-1 flex items-center justify-between gap-2"><label htmlFor={heightRangeId}>Altura</label><span className="font-medium tabular-nums text-slate-900">{activeHeight === null ? "Automática" : `${activeHeight} px`}</span></div>
            <input id={heightRangeId} type="range" min={80} max={1200} step={10} value={activeHeight ?? 360} aria-label="Altura da mídia" onChange={(event) => updateDimensions(activeWidth, Number(event.target.value))} className="h-8 w-full cursor-pointer" style={{ accentColor: "var(--accent)" }} />
            <button type="button" disabled={activeHeight === null} onClick={() => updateDimensions(activeWidth, null)} className="text-[11px] text-blue-700 underline underline-offset-2 disabled:text-slate-400 disabled:no-underline">Usar altura automática</button>
          </div>
          <p className="text-[10px] leading-4 text-slate-500">A mídia permanece centralizada e se adapta à largura disponível no quiz.</p>
        </div>}
      </div>

      {carouselMode && <div className="space-y-2 rounded-lg bg-slate-50 p-2">
        {images.map((image, index) => <div key={`${image}-${index}`} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white p-2">
          <QuizMedia url={image} alt={`Prévia da imagem ${index + 1}`} className="h-12 w-14 shrink-0 rounded object-cover" />
          <span className="min-w-0 flex-1 text-xs font-medium text-slate-700">Imagem {index + 1}</span>
          <div className="flex shrink-0 items-center gap-1">
            <button type="button" aria-label={`Mover imagem ${index + 1} para cima`} disabled={index === 0} onClick={() => moveImage(index, -1)} className="min-h-10 min-w-10 rounded p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
            <button type="button" aria-label={`Mover imagem ${index + 1} para baixo`} disabled={index === images.length - 1} onClick={() => moveImage(index, 1)} className="min-h-10 min-w-10 rounded p-2 text-slate-600 hover:bg-slate-100 disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
            <button type="button" aria-label={`Remover imagem ${index + 1}`} onClick={() => commitImages(images.filter((_, imageIndex) => imageIndex !== index))} className="min-h-10 min-w-10 rounded p-2 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
          </div>
        </div>)}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg border border-slate-200 bg-white p-3 text-xs">
          <label className="flex items-center gap-1"><input type="radio" checked={activePlayMode === "manual"} onChange={() => { setPlayMode("manual"); if (images.length > 0) onChange(serializeQuizMedia({ kind: "carousel", images, mode: "manual", intervalSeconds: activeIntervalSeconds, direction: activeDirection, width: activeWidth, height: activeHeight })); }} /> Manual</label>
          <label className="flex items-center gap-1"><input type="radio" checked={activePlayMode === "automatic"} onChange={() => { setPlayMode("automatic"); if (images.length > 0) onChange(serializeQuizMedia({ kind: "carousel", images, mode: "automatic", intervalSeconds: activeIntervalSeconds, direction: activeDirection, width: activeWidth, height: activeHeight })); }} /> Automático</label>
          {activePlayMode === "automatic" && <div className="flex w-full items-center gap-2 pt-1">
            <label htmlFor={intervalId} className="shrink-0 text-slate-700">A cada</label>
            <input id={intervalId} type="number" min={1} max={120} value={activeIntervalSeconds} onChange={(event) => { const seconds = Math.min(120, Math.max(1, Number(event.target.value) || 1)); setIntervalSeconds(seconds); if (images.length > 0) onChange(serializeQuizMedia({ kind: "carousel", images, mode: "automatic", intervalSeconds: seconds, direction: activeDirection, width: activeWidth, height: activeHeight })); }} className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100" />
            <IntervalHelp />
          </div>}
        </div>
      </div>}

      {value && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
          <QuizMedia url={value} alt={label} className="h-28 w-full object-cover" />
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          ref={inputRef}
          type="file"
          accept={allowVideo ? "image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm" : "image/png,image/jpeg,image/webp,image/gif"}
          multiple
          className="hidden"
          onChange={handleFileChange}
        />
        <button
          type="button"
          disabled={uploading || (carouselMode && images.length >= 10)}
          onClick={() => inputRef.current?.click()}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-800 hover:bg-blue-100 focus:outline-none focus:ring-2 focus:ring-blue-300 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          <Upload className="h-3.5 w-3.5" />
          {uploading ? "Enviando..." : "Upload"}
        </button>
      </div>

      {error && <p className="text-xs text-rose-600">{error}</p>}
      </>}
    </div>
  );
}

function IntervalHelp() {
  const [open, setOpen] = React.useState(false);
  const buttonRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!buttonRef.current?.contains(target) && !panelRef.current?.contains(target)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return (
    <>
      <button ref={buttonRef} type="button" aria-label="Ajuda sobre o intervalo automático" aria-expanded={open} onClick={() => setOpen((current) => !current)} className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-300">
        <CircleHelp className="h-5 w-5" />
      </button>
      {open && <div ref={panelRef} role="dialog" aria-label="Sobre o intervalo do carrossel" className="fixed bottom-3 right-3 z-[1000] max-h-[min(18rem,calc(100dvh-1.5rem))] w-[min(18rem,calc(100vw-1.5rem))] overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 text-left text-sm leading-5 text-slate-700 shadow-xl">
        <p className="font-semibold text-slate-900">Intervalo automático</p>
        <p className="mt-1">O número define quantos segundos cada imagem fica visível antes da próxima. Escolha um valor entre 1 e 120.</p>
      </div>}
    </>
  );
}
