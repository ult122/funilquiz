"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2, Type } from "lucide-react";
import { RichTextEditor } from "./RichTextEditor";
import { ImageUploadField } from "./ImageUploadField";

type ExtraText = { id: string; text: string; html?: string };
type ExtraImage = { id: string; imageUrl: string | null };

export function ContentOrderEditor({
  quizId,
  order,
  baseItems,
  texts,
  images,
  primaryMedia,
  onChange,
}: {
  quizId: string;
  order: string[];
  baseItems: { key: string; label: string }[];
  texts: ExtraText[];
  images: ExtraImage[];
  primaryMedia?: {
    value: string | null | undefined;
    hidden: boolean;
    onChange: (url: string | null) => void;
    onVisibilityChange: (hidden: boolean) => void;
  };
  onChange: (next: { order: string[]; texts: ExtraText[]; images: ExtraImage[] }) => void;
}) {
  const [chooserOpen, setChooserOpen] = React.useState(false);
  const labels = new Map(baseItems.map((item) => [item.key, item.label]));
  texts.forEach((item, index) => labels.set(`text:${item.id}`, `Texto ${index + 1}`));
  images.forEach((item, index) => labels.set(`extra-image:${item.id}`, `Imagem ${index + 1}`));

  function addElement(type: "text" | "image") {
    const id = crypto.randomUUID();
    onChange(type === "text"
      ? { order: [...order, `text:${id}`], texts: [...texts, { id, text: "" }], images }
      : { order: [...order, `extra-image:${id}`], texts, images: [...images, { id, imageUrl: null }] });
    setChooserOpen(false);
  }

  function move(key: string, delta: -1 | 1) {
    const index = order.indexOf(key);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= order.length) return;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    onChange({ order: next, texts, images });
  }

  function remove(key: string) {
    if (key === "image" && primaryMedia) {
      primaryMedia.onVisibilityChange(true);
      return;
    }
    const textId = key.startsWith("text:") ? key.slice(5) : null;
    const imageId = key.startsWith("extra-image:") ? key.slice(12) : null;
    onChange({
      order: order.filter((item) => item !== key),
      texts: textId ? texts.filter((item) => item.id !== textId) : texts,
      images: imageId ? images.filter((item) => item.id !== imageId) : images,
    });
  }

  return (
    <section className="space-y-2 rounded-xl border border-slate-200 p-3" aria-label="Ordem do conteúdo">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-700">Ordem do conteúdo</span>
        <div className="relative">
          <button type="button" aria-expanded={chooserOpen} onClick={() => setChooserOpen((open) => !open)} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-2 text-[11px] font-medium text-white hover:bg-slate-700">
            <Plus className="h-3.5 w-3.5" /> Adicionar elemento
          </button>
          {chooserOpen && <div role="group" aria-label="Tipo de elemento" className="absolute right-0 top-11 z-30 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
            <button type="button" onClick={() => addElement("text")} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-100"><Type className="h-4 w-4" /> Campo de texto</button>
            <button type="button" onClick={() => addElement("image")} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-100"><ImagePlus className="h-4 w-4" /> Imagem ou vídeo</button>
            {primaryMedia?.hidden && <button type="button" onClick={() => { primaryMedia.onVisibilityChange(false); setChooserOpen(false); }} className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-100"><ImagePlus className="h-4 w-4" /> Imagem principal</button>}
          </div>}
        </div>
      </div>
      {order.map((key, index) => {
        const textId = key.startsWith("text:") ? key.slice(5) : null;
        const imageId = key.startsWith("extra-image:") ? key.slice(12) : null;
        const text = textId ? texts.find((item) => item.id === textId) : null;
        const image = imageId ? images.find((item) => item.id === imageId) : null;
        const label = labels.get(key) ?? "Conteúdo";
        return <div key={key} className="space-y-2 rounded-lg bg-slate-50 p-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-600">{label}</span>
            <div className="flex gap-1">
              <button type="button" aria-label={`Mover ${label} para cima`} disabled={index === 0} onClick={() => move(key, -1)} className="rounded p-1 text-slate-500 hover:bg-white disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
              <button type="button" aria-label={`Mover ${label} para baixo`} disabled={index === order.length - 1} onClick={() => move(key, 1)} className="rounded p-1 text-slate-500 hover:bg-white disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
              {(textId || imageId || (key === "image" && primaryMedia)) && <button type="button" aria-label={`Remover ${label}`} onClick={() => remove(key)} className="rounded p-1 text-rose-500 hover:bg-white"><Trash2 className="h-3.5 w-3.5" /></button>}
            </div>
          </div>
          {text && <RichTextEditor label={label} value={text.html ?? text.text} placeholder="Digite o texto aqui..." minHeight="min-h-16" onChange={(html, plainText) => onChange({ order, texts: texts.map((item) => item.id === textId ? { ...item, text: plainText, html } : item), images })} />}
          {key === "image" && primaryMedia && <ImageUploadField quizId={quizId} label={label} value={primaryMedia.value} allowVideo collapsible onChange={primaryMedia.onChange} />}
          {image && <ImageUploadField quizId={quizId} label={label} value={image.imageUrl} allowVideo collapsible onChange={(imageUrl) => onChange({ order, texts, images: images.map((item) => item.id === imageId ? { ...item, imageUrl } : item) })} />}
        </div>;
      })}
    </section>
  );
}
