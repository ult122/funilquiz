"use client";

import * as React from "react";
import { Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const MAX_AUDIO_SIZE = 20 * 1024 * 1024;
const AUDIO_CONTENT_TYPES = ["audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/wav", "audio/x-wav", "audio/wave", "audio/ogg", "audio/webm", "audio/aac", "audio/flac", "audio/x-flac"] as const;
type AudioContentType = (typeof AUDIO_CONTENT_TYPES)[number];

const EXTENSION_TYPES: Record<string, AudioContentType> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  wav: "audio/wav",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  webm: "audio/webm",
  aac: "audio/aac",
  flac: "audio/flac",
};

export function AudioUploadField({
  quizId,
  value,
  onChange,
}: {
  quizId: string;
  value: string;
  onChange: (url: string) => void;
}) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function upload(file: File) {
    const extension = file.name.split(".").at(-1)?.toLowerCase() ?? "";
    const contentType = (AUDIO_CONTENT_TYPES as readonly string[]).includes(file.type)
      ? file.type as AudioContentType
      : file.type === "" ? EXTENSION_TYPES[extension] : undefined;

    if (!contentType) {
      setError("Use um arquivo MP3, M4A, WAV, OGG, WebM, AAC ou FLAC.");
      return;
    }
    if (file.size === 0 || file.size > MAX_AUDIO_SIZE) {
      setError("O áudio deve ter até 20 MB.");
      return;
    }

    setError(null);
    setUploading(true);
    try {
      const response = await fetch(`/api/quizzes/${quizId}/upload/audio`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType, size: file.size }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "Não foi possível preparar o envio do áudio.");
        return;
      }

      const supabase = createClient();
      const { error: uploadError } = await supabase.storage
        .from("quiz-assets")
        .uploadToSignedUrl(data.path, data.token, file, {
          contentType,
          cacheControl: "3600",
          upsert: false,
        });
      if (uploadError) {
        const message = uploadError.message.toLowerCase();
        setError(message.includes("mime type") && message.includes("not supported")
          ? "O Supabase ainda não permite este formato de áudio. Aplique a migration 016_audio_mime_types.sql ao projeto Supabase e tente novamente."
          : uploadError.message);
        return;
      }
      onChange(data.url);
    } catch {
      setError("Erro ao enviar o arquivo de áudio.");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept=".mp3,.m4a,.mp4,.wav,.ogg,.oga,.webm,.aac,.flac,audio/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-medium text-blue-800 hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Upload className="h-4 w-4" />
          {uploading ? "Enviando áudio..." : "Enviar arquivo de áudio"}
        </button>
        <span className="text-[11px] text-slate-500">MP3, M4A, WAV, OGG, WebM, AAC ou FLAC · até 20 MB</span>
      </div>
      {value && <audio controls preload="metadata" src={value} className="w-full" />}
      {error && <p role="alert" className="text-xs text-rose-600">{error}</p>}
    </div>
  );
}
