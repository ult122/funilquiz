"use client";

import * as React from "react";
import { THEME_PRESETS } from "@/lib/quiz/themes";
import type { QuizThemeConfig } from "@/lib/quiz/types";
import { ImageUploadField } from "./ImageUploadField";

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-2 rounded-xl border border-[#e5e5ea] px-3 py-2">
      <span className="text-xs text-slate-700">{label}</span>
      <div className="flex items-center gap-1.5">
        <span className="text-[11px] font-mono text-slate-400">{value}</span>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-6 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
        />
      </div>
    </label>
  );
}

export function ThemeCustomizer({
  quizId,
  theme,
  onChange,
}: {
  quizId: string;
  theme: QuizThemeConfig;
  onChange: (next: QuizThemeConfig) => void;
}) {
  function updateField<K extends keyof QuizThemeConfig>(
    key: K,
    val: QuizThemeConfig[K]
  ) {
    onChange({ ...theme, [key]: val });
  }

  return (
    <div className="space-y-5">
      {/* Modelos visuais prontos */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
          Modelos visuais prontos
        </h3>
        <div className="grid grid-cols-1 gap-2">
          {THEME_PRESETS.map((preset) => {
            const active = theme.presetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onChange({
                    ...preset.theme,
                    logoUrl: theme.logoUrl,
                    coverImageUrl: theme.coverImageUrl,
                  })
                }
                className={`flex items-center justify-between rounded-xl border p-3 text-left transition-all cursor-pointer ${
                  active
                    ? "border-[#c8c8ce] bg-[#f3f3f5] shadow-[0_1px_4px_rgba(0,0,0,0.07)]"
                    : "border-[#e5e5ea] bg-white hover:border-[#c8c8ce]"
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-[#424248]">
                    {preset.name}
                  </p>
                  <p className="text-[11px] leading-4 text-[#6e6e73]">
                    {preset.description}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span
                    className="h-4 w-4 rounded-full border border-slate-200"
                    style={{ backgroundColor: preset.theme.backgroundColor }}
                  />
                  <span
                    className="h-4 w-4 rounded-full border border-slate-200"
                    style={{ backgroundColor: preset.theme.buttonColor }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Cores */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Cores
        </h3>
        <div className="grid grid-cols-1 gap-2">
          <ColorField
            label="Fundo da página"
            value={theme.backgroundColor}
            onChange={(v) => updateField("backgroundColor", v)}
          />
          <ColorField
            label="Cartão / Superfície"
            value={theme.surfaceColor}
            onChange={(v) => updateField("surfaceColor", v)}
          />
          <ColorField
            label="Textos"
            value={theme.textColor}
            onChange={(v) => updateField("textColor", v)}
          />
          <ColorField
            label="Botões"
            value={theme.buttonColor}
            onChange={(v) => updateField("buttonColor", v)}
          />
          <ColorField
            label="Texto do botão"
            value={theme.buttonTextColor}
            onChange={(v) => updateField("buttonTextColor", v)}
          />
          <ColorField
            label="Barra de progresso"
            value={theme.progressColor}
            onChange={(v) => updateField("progressColor", v)}
          />
          <ColorField
            label="Bordas"
            value={theme.borderColor}
            onChange={(v) => updateField("borderColor", v)}
          />
        </div>
      </div>

      {/* Tipografia & Tamanhos */}
      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Tipografia e Layout
        </h3>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Fonte
            </label>
            <select
              value={theme.fontFamily}
              onChange={(e) =>
                updateField(
                  "fontFamily",
                  e.target.value as QuizThemeConfig["fontFamily"]
                )
              }
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white"
            >
              <option value="sans">Sans Moderna</option>
              <option value="luxury">Luxo editorial</option>
              <option value="display">Display</option>
              <option value="serif">Serif Editorial</option>
              <option value="mono">Monospace</option>
              <option value="rounded">Arredondada</option>
              <option value="humanist">Humanista</option>
              <option value="slab">Slab serif</option>
              <option value="condensed">Condensada</option>
              <option value="arial">Arial</option>
              <option value="verdana">Verdana</option>
              <option value="tahoma">Tahoma</option>
              <option value="trebuchet">Trebuchet MS</option>
              <option value="palatino">Palatino</option>
              <option value="garamond">Garamond</option>
              <option value="times">Times New Roman</option>
              <option value="courier">Courier New</option>
              <option value="impact">Impact</option>
              <option value="comic">Comic Sans</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Tamanho de texto
            </label>
            <select
              value={theme.textSize}
              onChange={(e) =>
                updateField(
                  "textSize",
                  e.target.value as QuizThemeConfig["textSize"]
                )
              }
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white"
            >
              <option value="sm">Compacto</option>
              <option value="md">Médio</option>
              <option value="lg">Grande</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Arredondamento
            </label>
            <select
              value={theme.borderRadius}
              onChange={(e) =>
                updateField(
                  "borderRadius",
                  e.target.value as QuizThemeConfig["borderRadius"]
                )
              }
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white"
            >
              <option value="none">Reto</option>
              <option value="sm">Suave</option>
              <option value="md">Médio</option>
              <option value="lg">Arredondado</option>
              <option value="full">Pílula</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Espaçamento
            </label>
            <select
              value={theme.spacing}
              onChange={(e) =>
                updateField(
                  "spacing",
                  e.target.value as QuizThemeConfig["spacing"]
                )
              }
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white"
            >
              <option value="compact">Compacto</option>
              <option value="comfortable">Confortável</option>
              <option value="spacious">Espaçoso</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Estilo alternativas
            </label>
            <select
              value={theme.optionStyle}
              onChange={(e) =>
                updateField(
                  "optionStyle",
                  e.target.value as QuizThemeConfig["optionStyle"]
                )
              }
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white"
            >
              <option value="card">Cartão</option>
              <option value="bordered">Borda destaque</option>
              <option value="pill">Pílula</option>
              <option value="minimal">Minimalista</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Indicador progresso
            </label>
            <select
              value={theme.progressStyle}
              onChange={(e) =>
                updateField(
                  "progressStyle",
                  e.target.value as QuizThemeConfig["progressStyle"]
                )
              }
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white"
            >
              <option value="bar">Barra superior</option>
              <option value="percentage">Percentual</option>
              <option value="steps">Etapas (1/5)</option>
              <option value="hidden">Oculto</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Layout pergunta
            </label>
            <select
              value={theme.questionLayout}
              onChange={(e) =>
                updateField(
                  "questionLayout",
                  e.target.value as QuizThemeConfig["questionLayout"]
                )
              }
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white"
            >
              <option value="centered">Centralizado</option>
              <option value="left">Alinhado à esquerda</option>
              <option value="split">Dividido com mídia</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Espessura borda
            </label>
            <select
              value={theme.borderWidth}
              onChange={(e) =>
                updateField(
                  "borderWidth",
                  e.target.value as QuizThemeConfig["borderWidth"]
                )
              }
              className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs bg-white"
            >
              <option value="0">Sem borda</option>
              <option value="1">Fina (1px)</option>
              <option value="2">Média (2px)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Logotipo e Imagem de capa */}
      <div className="space-y-4 pt-2 border-t border-slate-100">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Identidade visual
        </h3>
        <ImageUploadField
          quizId={quizId}
          label="Logotipo"
          value={theme.logoUrl}
          onChange={(url) => updateField("logoUrl", url)}
        />
        <ImageUploadField
          quizId={quizId}
          label="Imagem de capa"
          value={theme.coverImageUrl}
          onChange={(url) => updateField("coverImageUrl", url)}
        />
      </div>
    </div>
  );
}
