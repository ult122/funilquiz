"use client";

import * as React from "react";
import { Bold, Italic, Underline, Highlighter, Palette, CaseSensitive, SquareDashedBottom } from "lucide-react";
import { sanitizeQuestionTitleHtml } from "@/lib/quiz/richText";

const FONT_OPTIONS = [
  "Arial", "Arial Black", "Comic Sans MS", "Courier New", "Georgia",
  "Garamond", "Impact", "Palatino", "Tahoma", "Times New Roman",
  "Trebuchet MS", "Verdana", "system-ui", "serif", "sans-serif", "monospace",
];
const SIZE_OPTIONS = [
  { label: "12 px", value: "2" },
  { label: "14 px", value: "3" },
  { label: "16 px", value: "4" },
  { label: "18 px", value: "5" },
  { label: "24 px", value: "6" },
  { label: "32 px", value: "7" },
];

export function RichTextEditor({
  label,
  value,
  onChange,
  placeholder,
  minHeight = "min-h-10",
}: {
  label: string;
  value: string;
  onChange: (html: string, plainText: string) => void;
  placeholder?: string;
  minHeight?: string;
}) {
  const editorRef = React.useRef<HTMLDivElement>(null);
  const savedRangeRef = React.useRef<Range | null>(null);
  const [borderColor, setBorderColor] = React.useState("#64748b");

  const rememberSelection = React.useCallback(() => {
    const selection = window.getSelection();
    if (selection?.rangeCount && editorRef.current?.contains(selection.anchorNode)) {
      savedRangeRef.current = selection.getRangeAt(0).cloneRange();
    }
  }, []);

  const restoreSelection = React.useCallback(() => {
    const editor = editorRef.current;
    const range = savedRangeRef.current;
    if (!editor || !range || !editor.contains(range.commonAncestorContainer)) return false;
    editor.focus();
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    return Boolean(selection?.rangeCount);
  }, []);

  const commit = React.useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    onChange(
      sanitizeQuestionTitleHtml(editor.innerHTML),
      editor.innerText.replace(/\u00a0/g, " ").trim()
    );
  }, [onChange]);

  React.useEffect(() => {
    const editor = editorRef.current;
    if (editor && document.activeElement !== editor) {
      editor.innerHTML = sanitizeQuestionTitleHtml(value);
    }
  }, [value]);

  function applyCommand(command: string, argument?: string) {
    restoreSelection();
    document.execCommand(command, false, argument);
    commit();
    rememberSelection();
  }

  function wrapSelectionWithStyle(styles: {
    color?: string;
    backgroundColor?: string;
    border?: string;
    borderRadius?: string;
    padding?: string;
  }) {
    if (!restoreSelection()) return;
    const selection = window.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    const wrapper = document.createElement("span");
    Object.assign(wrapper.style, styles);
    wrapper.appendChild(range.extractContents());
    range.insertNode(wrapper);
    selection.removeAllRanges();
    const nextRange = document.createRange();
    nextRange.selectNodeContents(wrapper);
    selection.addRange(nextRange);
    savedRangeRef.current = nextRange.cloneRange();
    commit();
  }

  function applyBorder() {
    wrapSelectionWithStyle({
      border: `1px solid ${borderColor}`,
      borderRadius: "4px",
      padding: "0px 3px",
    });
  }

  const buttonClass = "inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-slate-600 transition-colors hover:bg-white hover:text-slate-900 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007aff]/35 active:bg-white";

  return (
    <div className="min-w-0">
      <label className="mb-1.5 block text-sm font-medium text-slate-800">{label}</label>
      <div className="overflow-hidden rounded-2xl border border-[#e5e5ea] bg-white shadow-sm transition-shadow focus-within:border-[#007aff]/45 focus-within:shadow-[0_0_0_4px_rgba(0,122,255,0.08)]">
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[#e5e5ea] bg-[#f5f5f7] p-2" aria-label="Ferramentas de formatação">
          <div className="flex items-center rounded-xl bg-[#e8e8ed] p-0.5" role="group" aria-label="Estilo do texto">
            <button type="button" className={buttonClass} title="Negrito" aria-label="Negrito" onMouseDown={(event) => event.preventDefault()} onClick={() => applyCommand("bold")}><Bold className="h-4 w-4" /></button>
            <button type="button" className={buttonClass} title="Itálico" aria-label="Itálico" onMouseDown={(event) => event.preventDefault()} onClick={() => applyCommand("italic")}><Italic className="h-4 w-4" /></button>
            <button type="button" className={buttonClass} title="Sublinhado" aria-label="Sublinhado" onMouseDown={(event) => event.preventDefault()} onClick={() => applyCommand("underline")}><Underline className="h-4 w-4" /></button>
          </div>
          <label className="flex h-9 items-center gap-1 rounded-xl border border-[#e5e5ea] bg-white px-2 shadow-sm" title="Fonte do texto">
            <CaseSensitive className="h-4 w-4 text-slate-500" />
            <select defaultValue="Arial" aria-label="Fonte" className="max-w-[102px] bg-transparent text-[11px] text-slate-700 outline-none" onMouseDown={rememberSelection} onChange={(event) => applyCommand("fontName", event.target.value)}>
              {FONT_OPTIONS.map((font) => <option key={font} value={font}>{font}</option>)}
            </select>
          </label>
          <select defaultValue="4" aria-label="Tamanho da fonte" title="Tamanho da fonte" className="h-9 max-w-[76px] rounded-xl border border-[#e5e5ea] bg-white px-2 text-[11px] text-slate-700 shadow-sm outline-none" onMouseDown={rememberSelection} onChange={(event) => applyCommand("fontSize", event.target.value)}>
            {SIZE_OPTIONS.map((size) => <option key={size.value} value={size.value}>{size.label}</option>)}
          </select>
          <label className="flex h-9 items-center gap-1 rounded-xl border border-[#e5e5ea] bg-white px-2 shadow-sm hover:bg-slate-50" title="Cor do texto">
            <Palette className="h-4 w-4 text-slate-600" />
            <input type="color" aria-label="Cor do texto" defaultValue="#1f2937" className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0" onPointerDown={rememberSelection} onChange={(event) => wrapSelectionWithStyle({ color: event.target.value })} />
          </label>
          <label className="flex h-9 items-center gap-1 rounded-xl border border-[#e5e5ea] bg-white px-2 shadow-sm hover:bg-slate-50" title="Cor de fundo do texto selecionado">
            <Highlighter className="h-4 w-4 text-slate-600" />
            <input type="color" aria-label="Cor de fundo do texto" defaultValue="#fff1a8" className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0" onPointerDown={rememberSelection} onChange={(event) => wrapSelectionWithStyle({ backgroundColor: event.target.value })} />
          </label>
          <label className="flex h-9 items-center gap-1 rounded-xl border border-[#e5e5ea] bg-white px-2 shadow-sm hover:bg-slate-50" title="Cor da borda">
            <SquareDashedBottom className="h-4 w-4 text-slate-500" />
            <input type="color" aria-label="Cor da borda" value={borderColor} onPointerDown={rememberSelection} onChange={(event) => setBorderColor(event.target.value)} className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0" />
          </label>
          <button type="button" className="h-9 rounded-xl border border-[#e5e5ea] bg-white px-3 text-[11px] font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007aff]/35" title="Aplicar contorno ao trecho selecionado" onMouseDown={(event) => event.preventDefault()} onClick={applyBorder}>Borda</button>
        </div>
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-label={label}
          aria-multiline="true"
          data-placeholder={placeholder}
          className={`${minHeight} max-h-64 w-full overflow-y-auto px-4 py-3 text-sm leading-6 text-[#1d1d1f] outline-none [&:empty]:before:pointer-events-none [&:empty]:before:text-[#86868b] [&:empty]:before:content-[attr(data-placeholder)]`}
          onInput={commit}
          onKeyUp={rememberSelection}
          onMouseUp={rememberSelection}
          onBlur={rememberSelection}
        />
      </div>
      <p className="mt-1.5 text-[11px] leading-4 text-[#86868b]">Selecione um trecho e escolha cor do texto, fundo ou borda. A prévia acompanha a formatação.</p>
    </div>
  );
}

