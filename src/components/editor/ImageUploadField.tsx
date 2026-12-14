"use client";

import * as React from "react";
import { Upload, Trash2, Link as LinkIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { QuizMedia } from "@/components/media/QuizMedia";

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

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    await uploadFile(file);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function uploadFile(file: File) {
    const isVideo = file.type.startsWith("video/");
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
        onChange(data.url);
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
      onChange(data.url);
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
        const file = event.dataTransfer.files[0];
        if (file) void uploadFile(file);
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

      {value && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
          <QuizMedia url={value} alt={label} className="h-28 w-full object-cover" />
        </div>
      )}

      <div className="flex items-center gap-2">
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
          className="hidden"
          onChange={handleFileChange}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer shrink-0"
        >
          <Upload className="h-3.5 w-3.5" />
          {uploading ? "Enviando..." : "Upload"}
        </button>
      </div>

      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  );
}
