"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, Columns3, Plus, Trash2 } from "lucide-react";
import type { QuizColumnLayoutBlock } from "@/lib/quiz/types";
import { ImageUploadField } from "./ImageUploadField";

type OrderItem = { key: string; label: string };

export function ColumnBlocksEditor({
  quizId,
  blocks,
  order,
  baseItems,
  showOrder = true,
  onChange,
}: {
  quizId: string;
  blocks: QuizColumnLayoutBlock[];
  order: string[];
  baseItems: OrderItem[];
  showOrder?: boolean;
  onChange: (blocks: QuizColumnLayoutBlock[], order: string[]) => void;
}) {
  function addBlock() {
    const id = crypto.randomUUID();
    const block: QuizColumnLayoutBlock = {
      id,
      columns: 2,
      direction: "horizontal",
      items: [0, 1].map(() => ({ id: crypto.randomUUID(), type: "text" as const, text: "", imageUrl: null })),
    };
    onChange([...blocks, block], [...order, `columns:${id}`]);
  }

  function updateBlock(id: string, update: Partial<QuizColumnLayoutBlock>) {
    onChange(blocks.map((block) => block.id === id ? { ...block, ...update } : block), order);
  }

  function moveOrder(key: string, delta: -1 | 1) {
    const index = order.indexOf(key);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= order.length) return;
    const next = [...order];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(blocks, next);
  }

  function removeBlock(id: string) {
    onChange(blocks.filter((block) => block.id !== id), order.filter((key) => key !== `columns:${id}`));
  }

  const labels = new Map(baseItems.map((item) => [item.key, item.label]));
  for (const [index, block] of blocks.entries()) labels.set(`columns:${block.id}`, `Bloco em colunas ${index + 1}`);

  return (
    <section className="space-y-3 rounded-xl border border-slate-200 p-3" aria-label="Conteúdo em colunas">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 className="flex items-center gap-1.5 text-xs font-semibold text-slate-800"><Columns3 className="h-4 w-4" /> Blocos em colunas</h4>
          <p className="mt-1 text-[11px] leading-4 text-slate-500">Cada bloco ocupa somente a sua própria linha. Escolha colunas lado a lado ou empilhadas.</p>
        </div>
        <button type="button" onClick={addBlock} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-2.5 text-xs font-medium text-white hover:bg-slate-700"><Plus className="h-3.5 w-3.5" /> Adicionar</button>
      </div>

      {showOrder && <div className="space-y-1.5">
        <p className="text-[11px] font-medium text-slate-600">Ordem dos elementos</p>
        {order.map((key, index) => <div key={key} className="flex min-h-9 items-center gap-2 rounded-lg bg-slate-50 px-2">
          <span className="min-w-0 flex-1 truncate text-xs text-slate-700">{labels.get(key) ?? "Conteúdo"}</span>
          <button type="button" aria-label={`Mover ${labels.get(key) ?? "conteúdo"} para cima`} disabled={index === 0} onClick={() => moveOrder(key, -1)} className="rounded p-1.5 text-slate-500 hover:bg-white disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
          <button type="button" aria-label={`Mover ${labels.get(key) ?? "conteúdo"} para baixo`} disabled={index === order.length - 1} onClick={() => moveOrder(key, 1)} className="rounded p-1.5 text-slate-500 hover:bg-white disabled:opacity-30"><ArrowDown className="h-3.5 w-3.5" /></button>
        </div>)}
      </div>}

      {blocks.map((block, blockIndex) => <div key={block.id} className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <div className="flex items-center justify-between gap-2">
          <h5 className="text-xs font-semibold text-slate-800">Bloco em colunas {blockIndex + 1}</h5>
          <button type="button" aria-label={`Remover bloco em colunas ${blockIndex + 1}`} onClick={() => removeBlock(block.id)} className="rounded p-2 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button>
        </div>
        <label className="block text-xs font-medium text-slate-700">Quantidade de colunas
          <select value={block.columns} onChange={(event) => {
            const columns = Number(event.target.value) as 2 | 3;
            const items = [...block.items];
            while (items.length < columns) items.push({ id: crypto.randomUUID(), type: "text", text: "", imageUrl: null });
            updateBlock(block.id, { columns, items });
          }} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value={2}>2 colunas</option><option value={3}>3 colunas</option>
          </select>
        </label>
        <label className="block text-xs font-medium text-slate-700">Disposição das colunas
          <select value={block.direction ?? "horizontal"} onChange={(event) => updateBlock(block.id, { direction: event.target.value as "horizontal" | "vertical" })} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="horizontal">Horizontal, lado a lado</option><option value="vertical">Vertical, empilhadas</option>
          </select>
        </label>
        <div className={`grid grid-cols-1 gap-2 ${block.columns === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
          {block.items.slice(0, block.columns).map((item, index) => <div key={item.id} className="min-w-0 space-y-2 rounded-lg border border-slate-200 bg-white p-2.5">
            <p className="text-[11px] font-semibold text-slate-700">Coluna {index + 1}</p>
            <label className="block text-[11px] text-slate-600">Conteúdo
              <select value={item.type} onChange={(event) => updateBlock(block.id, { items: block.items.map((current) => current.id === item.id ? { ...current, type: event.target.value as "text" | "image" } : current) })} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs">
                <option value="text">Texto</option><option value="image">Imagem</option>
              </select>
            </label>
            {item.type === "text" ? <textarea rows={4} value={item.text} onChange={(event) => updateBlock(block.id, { items: block.items.map((current) => current.id === item.id ? { ...current, text: event.target.value } : current) })} placeholder="Escreva nesta coluna" className="w-full resize-y rounded-lg border border-slate-200 px-2.5 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100" /> : <ImageUploadField quizId={quizId} label={`Imagem da coluna ${index + 1}`} value={item.imageUrl} allowVideo={false} onChange={(imageUrl) => updateBlock(block.id, { items: block.items.map((current) => current.id === item.id ? { ...current, imageUrl } : current) })} />}
          </div>)}
        </div>
      </div>)}
    </section>
  );
}
