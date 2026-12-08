"use client";

import * as React from "react";
import { Check, CloudOff, Loader2, AlertCircle } from "lucide-react";

export type AutoSaveStatus = "idle" | "saving" | "saved" | "offline" | "error";

export function SaveIndicator({ status }: { status: AutoSaveStatus }) {
  if (status === "idle") return null;

  return (
    <div
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium bg-black/5 backdrop-blur-xs"
      aria-live="polite"
    >
      {status === "saving" && (
        <>
          <Loader2 className="h-3 w-3 animate-spin" />
          <span>Salvando progresso...</span>
        </>
      )}
      {status === "saved" && (
        <>
          <Check className="h-3 w-3 text-emerald-600" />
          <span>Salvo automaticamente</span>
        </>
      )}
      {status === "offline" && (
        <>
          <CloudOff className="h-3 w-3 text-amber-600" />
          <span>Sem conexão — salvo no dispositivo</span>
        </>
      )}
      {status === "error" && (
        <>
          <AlertCircle className="h-3 w-3 text-rose-600" />
          <span>Tentando reenviar...</span>
        </>
      )}
    </div>
  );
}
