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

  function applyBorder() {
    if (!restoreSelection()) return;
    const selection = window.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    const wrapper = document.createElement("span");
    wrapper.style.border = `1px solid ${borderColor}`;
    wrapper.style.borderRadius = "3px";
    wrapper.style.padding = "0px 3px";
    wrapper.appendChild(range.extractContents());
    range.insertNode(wrapper);
    selection.removeAllRanges();
    const nextRange = document.createRange();
    nextRange.selectNodeContents(wrapper);
    selection.addRange(nextRange);
    savedRangeRef.current = nextRange.cloneRange();
    commit();
  }

  const buttonClass = "inline-flex h-8 min-w-8 items-center justify-center rounded-md border border-slate-200 bg-white px-1.5 text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500";

  return (
    <div className="min-w-0">
      <label className="mb-1 block text-xs font-medium text-slate-700">{label}</label>
      <div className="rounded-lg border border-slate-200 bg-white focus-within:border-violet-400 focus-within:ring-2 focus-within:ring-violet-100">
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-100 p-1.5" aria-label="Ferramentas de formatação">
          <button type="button" className={buttonClass} title="Negrito" aria-label="Negrito" onMouseDown={(event) => event.preventDefault()} onClick={() => applyCommand("bold")}><Bold className="h-3.5 w-3.5" /></button>
          <button type="button" className={buttonClass} title="Itálico" aria-label="Itálico" onMouseDown={(event) => event.preventDefault()} onClick={() => applyCommand("italic")}><Italic className="h-3.5 w-3.5" /></button>
          <button type="button" className={buttonClass} title="Sublinhado" aria-label="Sublinhado" onMouseDown={(event) => event.preventDefault()} onClick={() => applyCommand("underline")}><Underline className="h-3.5 w-3.5" /></button>
          <label className="flex h-8 items-center gap-1 rounded-md border border-slate-200 px-1.5" title="Fonte do texto">
            <CaseSensitive className="h-3.5 w-3.5 text-slate-500" />
            <select defaultValue="Arial" aria-label="Fonte" className="max-w-[92px] bg-transparent text-[10px] outline-none" onMouseDown={rememberSelection} onChange={(event) => applyCommand("fontName", event.target.value)}>
              {FONT_OPTIONS.map((font) => <option key={font} value={font}>{font}</option>)}
            </select>
          </label>
          <select defaultValue="4" aria-label="Tamanho da fonte" title="Tamanho da fonte" className="h-8 max-w-[72px] rounded-md border border-slate-200 bg-white px-1 text-[10px] outline-none" onMouseDown={rememberSelection} onChange={(event) => applyCommand("fontSize", event.target.value)}>
            {SIZE_OPTIONS.map((size) => <option key={size.value} value={size.value}>{size.label}</option>)}
          </select>
          <label className="flex h-8 items-center gap-1 rounded-md border border-slate-200 px-1.5 hover:bg-slate-100" title="Cor do texto">
            <Palette className="h-3.5 w-3.5 text-slate-600" />
            <input type="color" aria-label="Cor do texto" defaultValue="#1f2937" className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0" onPointerDown={rememberSelection} onChange={(event) => applyCommand("foreColor", event.target.value)} />
          </label>
          <label className="flex h-8 items-center gap-1 rounded-md border border-slate-200 px-1.5 hover:bg-slate-100" title="Cor de destaque">
            <Highlighter className="h-3.5 w-3.5 text-slate-600" />
            <input type="color" aria-label="Cor de destaque" defaultValue="#fff1a8" className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0" onPointerDown={rememberSelection} onChange={(event) => applyCommand("hiliteColor", event.target.value)} />
          </label>
          <label className="flex h-8 items-center gap-1 rounded-md border border-slate-200 px-1" title="Cor da borda">
            <SquareDashedBottom className="h-3.5 w-3.5 text-slate-500" />
            <input type="color" aria-label="Cor da borda" value={borderColor} onPointerDown={rememberSelection} onChange={(event) => setBorderColor(event.target.value)} className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0" />
          </label>
          <button type="button" className={`${buttonClass} text-[10px]`} title="Aplicar borda ao trecho selecionado" onMouseDown={(event) => event.preventDefault()} onClick={applyBorder}>Borda</button>
        </div>
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-label={label}
          aria-multiline="true"
          data-placeholder={placeholder}
          className={`${minHeight} max-h-64 w-full overflow-y-auto px-3 py-2 text-xs leading-relaxed outline-none [&:empty]:before:pointer-events-none [&:empty]:before:text-slate-400 [&:empty]:before:content-[attr(data-placeholder)]`}
          onInput={commit}
          onKeyUp={rememberSelection}
          onMouseUp={rememberSelection}
          onBlur={rememberSelection}
        />
      </div>
      <p className="mt-1 text-[10px] text-slate-400">Selecione um trecho para formatá-lo. A borda é aplicada ao texto selecionado.</p>
    </div>
  );
}

