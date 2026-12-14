"use client";

import * as React from "react";
import { Upload, Trash2, Link as LinkIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { QuizMedia } from "@/components/media/QuizMedia";
import { parseQuizMedia, serializeQuizMedia } from "@/lib/quiz/media";

const MAX_VIDEO_SIZE = 20 * 1024 * 1024;
const VIDEO_TYPES = ["video/mp4", "video/webm"];

export function ImageUploadField({
  quizId,
  label,
  value,
  onChange,
  placeholder = "https://... ou envie um arquivo",
  allowVideo = false,
}: {
  quizId: string;
  label: string;
  value: string | null | undefined;
  onChange: (url: string | null) => void;
  placeholder?: string;
  allowVideo?: boolean;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [carouselMode, setCarouselMode] = React.useState(false);
  const [images, setImages] = React.useState<string[]>([]);
  const imagesRef = React.useRef<string[]>([]);
  const [playMode, setPlayMode] = React.useState<"manual" | "automatic">("manual");
  const [intervalSeconds, setIntervalSeconds] = React.useState(5);
  const [imageLink, setImageLink] = React.useState("");

  React.useEffect(() => {
    const carousel = value ? parseQuizMedia(value) : null;
    if (carousel) {
      setCarouselMode(true);
      setImages(carousel.images);
      imagesRef.current = carousel.images;
      setPlayMode(carousel.mode);
      setIntervalSeconds(carousel.intervalSeconds);
    } else {
      setCarouselMode(false);
      setImages(value ? [value] : []);
      imagesRef.current = value ? [value] : [];
    }
  }, [value]);

  function commitImages(next: string[], mode = playMode, seconds = intervalSeconds) {
    imagesRef.current = next;
    setImages(next);
    onChange(next.length === 0 ? null : next.length === 1 && !carouselMode
      ? next[0]
      : serializeQuizMedia({ kind: "carousel", images: next, mode, intervalSeconds: seconds }));
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    for (const file of files) await uploadFile(file, carouselMode || files.length > 1);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function uploadFile(file: File, addToCarousel = false) {
    const isVideo = file.type.startsWith("video/");
    if (addToCarousel && imagesRef.current.length >= 10) {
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
        if (addToCarousel) commitImages([...imagesRef.current, data.url]);
        else onChange(data.url);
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
      if (addToCarousel) commitImages([...imagesRef.current, data.url]);
      else onChange(data.url);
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
        if (files.length) void (async () => { for (const file of files) await uploadFile(file, carouselMode || files.length > 1); })();
      }}
    >
      <p className="text-[10px] text-slate-400">
        {allowVideo ? "Solte uma imagem ou vídeo aqui ou use Upload" : "Solte uma imagem aqui ou use Upload"}
      </p>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-700">{label}</span>
        {value && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="inline-flex items-center gap-1 text-xs text-rose-600 hover:text-rose-700 cursor-pointer"
          >
            <Trash2 className="h-3 w-3" />
            Remover
          </button>
        )}
      </div>

      <label className="flex items-center gap-2 text-xs text-slate-700">
        <input type="checkbox" checked={carouselMode} onChange={(event) => {
          const enabled = event.target.checked;
          setCarouselMode(enabled);
          if (enabled) {
            const initial = value && !parseQuizMedia(value) ? [value] : images;
            setImages(initial);
            imagesRef.current = initial;
            onChange(initial.length > 0 ? serializeQuizMedia({ kind: "carousel", images: initial, mode: playMode, intervalSeconds }) : null);
          } else {
            onChange(images[0] ?? null);
          }
        }} className="rounded accent-blue-600" />
        Usar carrossel (até 10 imagens)
      </label>

      {carouselMode && <div className="space-y-2 rounded-lg bg-slate-50 p-2">
        {images.map((image, index) => <div key={`${image}-${index}`} className="flex items-center justify-between gap-2 text-xs text-slate-600">
          <span className="truncate">Imagem {index + 1}: {image}</span>
          <button type="button" onClick={() => commitImages(images.filter((_, imageIndex) => imageIndex !== index))} className="text-rose-600">Remover</button>
        </div>)}
        <div className="flex gap-2">
          <input type="url" value={imageLink} onChange={(event) => setImageLink(event.target.value)} placeholder="https://..." className="min-w-0 flex-1 rounded border border-slate-200 px-2 py-1 text-xs" />
          <button type="button" disabled={!imageLink.trim() || images.length >= 10} onClick={() => { commitImages([...images, imageLink.trim()]); setImageLink(""); }} className="rounded bg-white px-2 py-1 text-xs disabled:opacity-40">Adicionar URL</button>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <label className="flex items-center gap-1"><input type="radio" checked={playMode === "manual"} onChange={() => { setPlayMode("manual"); if (images.length > 1) onChange(serializeQuizMedia({ kind: "carousel", images, mode: "manual", intervalSeconds })); }} /> Manual</label>
          <label className="flex items-center gap-1"><input type="radio" checked={playMode === "automatic"} onChange={() => { setPlayMode("automatic"); if (images.length > 1) onChange(serializeQuizMedia({ kind: "carousel", images, mode: "automatic", intervalSeconds })); }} /> Automático</label>
          {playMode === "automatic" && <><span>a cada</span><input type="number" min={1} max={120} value={intervalSeconds} onChange={(event) => { const seconds = Math.min(120, Math.max(1, Number(event.target.value) || 1)); setIntervalSeconds(seconds); if (images.length > 1) onChange(serializeQuizMedia({ kind: "carousel", images, mode: "automatic", intervalSeconds: seconds })); }} className="w-14 rounded border border-slate-200 px-1 py-0.5" /><span>segundos</span></>}
        </div>
      </div>}

      {value && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
          <QuizMedia url={value} alt={label} className="h-28 w-full object-cover" />
        </div>
      )}

      {!carouselMode && <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <LinkIcon className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="url"
            value={value ?? ""}
            onChange={(e) => onChange(e.target.value.trim() || null)}
            placeholder={placeholder}
            className="w-full rounded-lg border border-slate-200 pl-8 pr-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-blue-500"
          />
        </div>
        <input
          ref={inputRef}
          type="file"
          accept={allowVideo ? "image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm" : "image/png,image/jpeg,image/webp,image/gif"}
          multiple={carouselMode}
          className="hidden"
          onChange={handleFileChange}
        />
        <button
          type="button"
          disabled={uploading || (carouselMode && images.length >= 10)}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer shrink-0"
        >
          <Upload className="h-3.5 w-3.5" />
          {uploading ? "Enviando..." : "Upload"}
        </button>
      </div>}

      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  );
}
