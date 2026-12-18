"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { Bold, Italic, Underline, Palette, Highlighter, CaseSensitive, RotateCcw, ChevronDown, ChevronUp, AlignHorizontalSpaceAround, AlignVerticalSpaceAround, AlignLeft, AlignCenter, AlignRight, AlignJustify, IndentDecrease, IndentIncrease, X, CircleHelp } from "lucide-react";
import { escapeHtmlText } from "@/lib/quiz/answerVariables";
import { sanitizeQuestionTitleHtml } from "@/lib/quiz/richText";

const FONT_OPTIONS = [
  "Arial", "Calibri", "Cambria", "Candara", "Comic Sans MS", "Consolas",
  "Courier New", "Georgia", "Helvetica", "Lucida Sans", "Lucida Sans Unicode", "Palatino",
  "Segoe UI", "Tahoma", "Times New Roman", "Trebuchet MS", "Verdana",
  "serif", "sans-serif", "monospace",
];
const SIZE_OPTIONS = [
  "12px", "14px", "16px", "18px", "20px", "24px", "28px", "32px", "40px", "48px",
];
const DEFAULT_TEXT_COLOR = "#1f2937";
const TEXT_COLOR_PRESETS = [
  { name: "Preto", value: "#111827" },
  { name: "Cinza", value: "#6b7280" },
  { name: "Branco", value: "#ffffff" },
  { name: "Vermelho", value: "#dc2626" },
  { name: "Laranja", value: "#ea580c" },
  { name: "Amarelo", value: "#ca8a04" },
  { name: "Verde", value: "#16a34a" },
  { name: "Azul", value: "#2563eb" },
  { name: "Roxo", value: "#7c3aed" },
  { name: "Rosa", value: "#db2777" },
];
const HIGHLIGHT_COLOR_PRESETS = [
  { name: "Amarelo", value: "#fef08a" },
  { name: "Verde", value: "#bbf7d0" },
  { name: "Azul", value: "#bfdbfe" },
  { name: "Rosa", value: "#fbcfe8" },
  { name: "Laranja", value: "#fed7aa" },
  { name: "Roxo", value: "#ddd6fe" },
  { name: "Cinza", value: "#e5e7eb" },
  { name: "Vermelho", value: "#fecaca" },
];

export function RichTextEditor({
  label,
  value,
  onChange,
  placeholder,
  minHeight = "min-h-10",
  defaultCollapsed = false,
  showLabel = true,
  hideCollapsedPreview = false,
}: {
  label: string;
  value: string;
  onChange: (html: string, plainText: string) => void;
  placeholder?: string;
  minHeight?: string;
  defaultCollapsed?: boolean;
  showLabel?: boolean;
  hideCollapsedPreview?: boolean;
}) {
  const panelId = React.useId();
  const spacingPanelId = React.useId();
  const editorRef = React.useRef<HTMLDivElement>(null);
  const spacingPopoverRef = React.useRef<HTMLDivElement>(null);
  const spacingTriggerRef = React.useRef<HTMLButtonElement>(null);
  const colorPopoverRef = React.useRef<HTMLDivElement>(null);
  const colorTriggerRef = React.useRef<HTMLButtonElement>(null);
  const highlightPopoverRef = React.useRef<HTMLDivElement>(null);
  const highlightTriggerRef = React.useRef<HTMLButtonElement>(null);
  const helpTriggerRef = React.useRef<HTMLButtonElement>(null);
  const helpPopoverRef = React.useRef<HTMLSpanElement>(null);
  const helpTimerRef = React.useRef<number | null>(null);
  const savedRangeRef = React.useRef<Range | null>(null);
  const colorPickerActiveRef = React.useRef(false);
  const colorTargetsRef = React.useRef<HTMLSpanElement[]>([]);
  const [fontFamily, setFontFamily] = React.useState("");
  const [fontSize, setFontSize] = React.useState("");
  const [letterSpacing, setLetterSpacing] = React.useState(0);
  const [lineHeight, setLineHeight] = React.useState(1.5);
  const [textAlignment, setTextAlignment] = React.useState<"left" | "center" | "right" | "justify">("left");
  const [activeFormatting, setActiveFormatting] = React.useState({ bold: false, italic: false, underline: false });
  const [collapsed, setCollapsed] = React.useState(defaultCollapsed);
  const [colorPopoverOpen, setColorPopoverOpen] = React.useState(false);
  const [highlightPopoverOpen, setHighlightPopoverOpen] = React.useState(false);
  const [highlightCustomColor, setHighlightCustomColor] = React.useState("#fef08a");
  const [highlightPopoverStyle, setHighlightPopoverStyle] = React.useState<React.CSSProperties>({ left: 12, top: 12, width: 240 });
  const [customHexColor, setCustomHexColor] = React.useState(DEFAULT_TEXT_COLOR);
  const [colorPopoverStyle, setColorPopoverStyle] = React.useState<React.CSSProperties>({ left: 12, top: 12, width: 224 });
  const [helpOpen, setHelpOpen] = React.useState(false);
  const [helpPopoverStyle, setHelpPopoverStyle] = React.useState<React.CSSProperties>({ left: 12, top: 12, width: 288 });
  const [spacingPopoverOpen, setSpacingPopoverOpen] = React.useState(false);
  const [spacingPopoverStyle, setSpacingPopoverStyle] = React.useState<React.CSSProperties>({
    left: 12,
    top: 12,
    width: 270,
  });
  const spacingControlFocusedRef = React.useRef(false);

  const updateFormattingState = React.useCallback(() => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection?.rangeCount || selection.isCollapsed || !editor.contains(selection.anchorNode)) {
      setActiveFormatting({ bold: false, italic: false, underline: false });
      setFontFamily("");
      return;
    }
    const segments = getSelectedTextSegments(editor, selection.getRangeAt(0));
    if (!segments.length) {
      setFontFamily("");
      return;
    }
    const selectedFonts = segments.map(({ node }) =>
      window.getComputedStyle(node.parentElement ?? editor).fontFamily.trim()
    );
    const firstFont = selectedFonts[0];
    setFontFamily(firstFont && selectedFonts.every((font) => font.toLowerCase() === firstFont.toLowerCase()) ? firstFont : "");
    setActiveFormatting({
      bold: segments.every(({ node }) => Number.parseInt(window.getComputedStyle(node.parentElement ?? editor).fontWeight, 10) >= 600),
      italic: segments.every(({ node }) => window.getComputedStyle(node.parentElement ?? editor).fontStyle === "italic"),
      underline: segments.every(({ node }) => window.getComputedStyle(node.parentElement ?? editor).textDecorationLine.includes("underline")),
    });
  }, []);

  const rememberSelection = React.useCallback(() => {
    // Native color pickers can report pointer activity against the editor while
    // the user is dragging through the palette. Keep the original text range.
    if (colorPickerActiveRef.current) return;
    const selection = window.getSelection();
    if (selection?.rangeCount && editorRef.current?.contains(selection.anchorNode)) {
      savedRangeRef.current = selection.getRangeAt(0).cloneRange();
    }
    updateFormattingState();
  }, [updateFormattingState]);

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
    if (editor && document.activeElement !== editor && !spacingControlFocusedRef.current && !colorPickerActiveRef.current) {
      editor.innerHTML = sanitizeQuestionTitleHtml(value);
    }
  }, [collapsed, value]);

  React.useEffect(() => {
    if (!spacingPopoverOpen) return;
    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (
        !spacingPopoverRef.current?.contains(target) &&
        !spacingTriggerRef.current?.contains(target)
      ) {
        setSpacingPopoverOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setSpacingPopoverOpen(false);
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [spacingPopoverOpen]);

  React.useLayoutEffect(() => {
    if (!helpOpen) return;
    function positionHelp() {
      const trigger = helpTriggerRef.current;
      const popover = helpPopoverRef.current;
      if (!trigger || !popover) return;
      const rect = trigger.getBoundingClientRect();
      const padding = 12;
      const width = Math.min(288, window.innerWidth - padding * 2);
      const left = Math.max(padding, Math.min(rect.right - width, window.innerWidth - width - padding));
      const height = popover.offsetHeight;
      const below = rect.bottom + 8;
      const top = below + height <= window.innerHeight - padding
        ? below
        : Math.max(padding, rect.top - height - 8);
      setHelpPopoverStyle({ left, top, width });
    }
    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (!helpTriggerRef.current?.contains(target) && !helpPopoverRef.current?.contains(target)) {
        setHelpOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setHelpOpen(false);
    }
    positionHelp();
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", positionHelp);
    window.addEventListener("scroll", positionHelp, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", positionHelp);
      window.removeEventListener("scroll", positionHelp, true);
    };
  }, [helpOpen]);

  React.useEffect(() => () => {
    if (helpTimerRef.current !== null) window.clearTimeout(helpTimerRef.current);
  }, []);

  function scheduleHelpClose() {
    if (helpTimerRef.current !== null) window.clearTimeout(helpTimerRef.current);
    helpTimerRef.current = window.setTimeout(() => setHelpOpen(false), 160);
  }

  function keepHelpOpen() {
    if (helpTimerRef.current !== null) window.clearTimeout(helpTimerRef.current);
    helpTimerRef.current = null;
  }

  React.useLayoutEffect(() => {
    if (!colorPopoverOpen) return;
    function positionColorPopover() {
      const trigger = colorTriggerRef.current;
      const popover = colorPopoverRef.current;
      if (!trigger || !popover) return;
      const rect = trigger.getBoundingClientRect();
      const padding = 12;
      const width = Math.min(224, window.innerWidth - padding * 2);
      const height = Math.min(popover.scrollHeight, window.innerHeight - padding * 2);
      const left = Math.max(padding, Math.min(rect.left, window.innerWidth - width - padding));
      const below = rect.bottom + 8;
      const top = below + height <= window.innerHeight - padding
        ? below
        : Math.max(padding, Math.min(rect.top - height - 8, window.innerHeight - height - padding));
      setColorPopoverStyle({ left, top, width });
    }
    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (!colorPopoverRef.current?.contains(target) && !colorTriggerRef.current?.contains(target)) {
        setColorPopoverOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setColorPopoverOpen(false);
    }
    positionColorPopover();
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", positionColorPopover);
    window.addEventListener("scroll", positionColorPopover, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", positionColorPopover);
      window.removeEventListener("scroll", positionColorPopover, true);
    };
  }, [colorPopoverOpen]);

  React.useLayoutEffect(() => {
    if (!highlightPopoverOpen) return;
    function positionHighlightPopover() {
      const trigger = highlightTriggerRef.current;
      const popover = highlightPopoverRef.current;
      if (!trigger || !popover) return;
      const rect = trigger.getBoundingClientRect();
      const padding = 12;
      const width = Math.min(240, window.innerWidth - padding * 2);
      const height = Math.min(popover.scrollHeight, window.innerHeight - padding * 2);
      const left = Math.max(padding, Math.min(rect.left, window.innerWidth - width - padding));
      const below = rect.bottom + 8;
      const top = below + height <= window.innerHeight - padding
        ? below
        : Math.max(padding, Math.min(rect.top - height - 8, window.innerHeight - height - padding));
      setHighlightPopoverStyle({ left, top, width });
    }
    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (!highlightPopoverRef.current?.contains(target) && !highlightTriggerRef.current?.contains(target)) setHighlightPopoverOpen(false);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setHighlightPopoverOpen(false);
    }
    positionHighlightPopover();
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", positionHighlightPopover);
    window.addEventListener("scroll", positionHighlightPopover, true);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", positionHighlightPopover);
      window.removeEventListener("scroll", positionHighlightPopover, true);
    };
  }, [highlightPopoverOpen]);

  React.useLayoutEffect(() => {
    if (!spacingPopoverOpen) return;
    function positionPopover() {
      const trigger = spacingTriggerRef.current;
      const popover = spacingPopoverRef.current;
      if (!trigger || !popover) return;
      const triggerRect = trigger.getBoundingClientRect();
      const viewportPadding = 12;
      const width = Math.min(270, window.innerWidth - viewportPadding * 2);
      const height = Math.min(
        popover.scrollHeight,
        window.innerHeight - viewportPadding * 2
      );
      const left = Math.max(
        viewportPadding,
        Math.min(triggerRect.left, window.innerWidth - width - viewportPadding)
      );
      const belowTop = triggerRect.bottom + 8;
      const top = belowTop + height <= window.innerHeight - viewportPadding
        ? belowTop
        : Math.max(viewportPadding, triggerRect.top - height - 8);
      setSpacingPopoverStyle({ left, top, width });
    }
    positionPopover();
    window.addEventListener("resize", positionPopover);
    window.addEventListener("scroll", positionPopover, true);
    return () => {
      window.removeEventListener("resize", positionPopover);
      window.removeEventListener("scroll", positionPopover, true);
    };
  }, [spacingPopoverOpen]);

  function applyCommand(command: "bold" | "italic" | "underline") {
    if (!restoreSelection()) return;
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection?.rangeCount || selection.isCollapsed) return;
    const segments = getSelectedTextSegments(editor, selection.getRangeAt(0));
    if (!segments.length) return;
    const allActive = segments.every(({ node }) => {
      const style = window.getComputedStyle(node.parentElement ?? editor);
      if (command === "bold") return Number.parseInt(style.fontWeight, 10) >= 600;
      if (command === "italic") return style.fontStyle === "italic";
      return style.textDecorationLine.includes("underline");
    });
    if (command === "bold") wrapSelectionWithStyle({ fontWeight: allActive ? "normal" : "bold" });
    else if (command === "italic") wrapSelectionWithStyle({ fontStyle: allActive ? "normal" : "italic" });
    else if (allActive) removeUnderlineFromSelection();
    else wrapSelectionWithStyle({ textDecoration: "underline" });
    updateFormattingState();
  }

  function getFormattingBlocks(editor: HTMLElement, range: Range) {
    const blocks = new Set<HTMLElement>();
    const segments = getSelectedTextSegments(editor, range);
    const nodes = segments.length ? segments.map(({ node }) => node) : [range.startContainer];
    for (const node of nodes) {
      const element = node instanceof HTMLElement ? node : node.parentElement;
      const block = element?.closest<HTMLElement>("div, p, li, [data-rich-layout='block'], [data-rich-spacing='line']");
      if (block && block !== editor && editor.contains(block)) blocks.add(block);
    }

    if (blocks.size === 0) {
      let wrapper = Array.from(editor.children).find((child): child is HTMLSpanElement =>
        child instanceof HTMLSpanElement && child.dataset.richLayout === "block"
      );
      if (!wrapper || wrapper.parentElement !== editor) {
        wrapper = document.createElement("span");
        wrapper.dataset.richLayout = "block";
        wrapper.style.display = "block";
        while (editor.firstChild) wrapper.appendChild(editor.firstChild);
        editor.appendChild(wrapper);
      }
      blocks.add(wrapper);
    }
    return blocks;
  }

  function applyTextAlignment(alignment: "left" | "center" | "right" | "justify") {
    if (!restoreSelection()) return;
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection?.rangeCount) return;
    for (const block of getFormattingBlocks(editor, selection.getRangeAt(0))) {
      block.dataset.richLayout = "block";
      block.style.display = "block";
      block.style.textAlign = alignment;
    }
    setTextAlignment(alignment);
    commit();
  }

  function changeIndent(delta: -1 | 1) {
    if (!restoreSelection()) return;
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection?.rangeCount) return;
    for (const block of getFormattingBlocks(editor, selection.getRangeAt(0))) {
      block.dataset.richLayout = "block";
      block.style.display = "block";
      const current = Number.parseFloat(window.getComputedStyle(block).marginLeft) || 0;
      block.style.marginLeft = `${Math.min(240, Math.max(0, current + delta * 24))}px`;
    }
    commit();
  }

  function getSelectedTextSegments(editor: HTMLElement, range: Range) {
    const segments: { node: Text; start: number; end: number }[] = [];
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    let current = walker.nextNode();
    while (current) {
      const node = current as Text;
      const nodeRange = document.createRange();
      nodeRange.selectNodeContents(node);
      if (range.intersectsNode(node)) {
        const startsBeforeNode = range.compareBoundaryPoints(Range.START_TO_START, nodeRange) <= 0;
        const endsAfterNode = range.compareBoundaryPoints(Range.END_TO_END, nodeRange) >= 0;
        const start = startsBeforeNode ? 0 : range.startContainer === node ? range.startOffset : 0;
        const end = endsAfterNode ? node.length : range.endContainer === node ? range.endOffset : node.length;
        if (end > start) segments.push({ node, start, end });
      }
      current = walker.nextNode();
    }
    return segments;
  }

  function selectTextSegments(segments: Text[]) {
    if (!segments.length) return;
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.setStart(segments[0], 0);
    range.setEnd(segments[segments.length - 1], segments[segments.length - 1].length);
    selection.removeAllRanges();
    selection.addRange(range);
    savedRangeRef.current = range.cloneRange();
  }

  function wrapSelectionWithStyle(styles: {
    color?: string;
    backgroundColor?: string;
    fontFamily?: string;
    fontSize?: string;
    letterSpacing?: string;
    lineHeight?: string;
    fontWeight?: string;
    fontStyle?: string;
    textDecoration?: string;
    borderRadius?: string;
    padding?: string;
  }) {
    if (!restoreSelection()) return false;
    const selection = window.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed) return false;
    const range = selection.getRangeAt(0);
    const segments = getSelectedTextSegments(editorRef.current!, range);
    if (!segments.length) return false;
    const selectedNodes = new Map<Text, Text>();
    for (const segment of [...segments].reverse()) {
      segment.node.splitText(segment.end);
      const selected = segment.start > 0 ? segment.node.splitText(segment.start) : segment.node;
      const wrapper = document.createElement("span");
      Object.assign(wrapper.style, styles);
      selected.parentNode?.insertBefore(wrapper, selected);
      wrapper.appendChild(selected);
      selectedNodes.set(segment.node, selected);
    }
    selectTextSegments(segments.map((segment) => selectedNodes.get(segment.node)!).filter(Boolean));
    commit();
    return true;
  }

  function removeUnderlineFromSelection() {
    if (!restoreSelection()) return;
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection?.rangeCount || selection.isCollapsed) return;
    const segments = getSelectedTextSegments(editor, selection.getRangeAt(0));
    if (!segments.length) return;
    const selectedNodes = new Map<Text, Text>();
    for (const segment of [...segments].reverse()) {
      segment.node.splitText(segment.end);
      const selected = segment.start > 0 ? segment.node.splitText(segment.start) : segment.node;
      selectedNodes.set(segment.node, selected);
    }

    for (const selected of selectedNodes.values()) {
      let underline: HTMLElement | null = selected.parentElement;
      while (underline && underline !== editor && underline.tagName !== "U" && !(underline instanceof HTMLSpanElement && underline.style.textDecorationLine.includes("underline"))) {
        underline = underline.parentElement;
      }
      if (!underline || underline === editor || !underline.parentElement) continue;

      const wrappers: HTMLElement[] = [];
      let ancestor = selected.parentElement;
      while (ancestor && ancestor !== underline) {
        wrappers.unshift(ancestor);
        ancestor = ancestor.parentElement;
      }
      const lifted = document.createElement("span");
      if (underline.tagName !== "U") {
        for (const attribute of Array.from(underline.attributes)) lifted.setAttribute(attribute.name, attribute.value);
      }
      lifted.style.textDecoration = "none";
      let current: HTMLElement = lifted;
      for (const wrapper of wrappers) {
        const clone = wrapper.cloneNode(false) as HTMLElement;
        current.appendChild(clone);
        current = clone;
      }
      current.appendChild(selected);
      underline.parentElement.insertBefore(lifted, underline.nextSibling);
      if (!underline.textContent) underline.remove();
    }

    selectTextSegments(segments.map((segment) => selectedNodes.get(segment.node)!).filter(Boolean));
    commit();
  }

  function startColorPicker() {
    colorPickerActiveRef.current = false;
    rememberSelection();
    colorTargetsRef.current = [];
    colorPickerActiveRef.current = true;
  }

  function applyPickerColor(color: string) {
    setCustomHexColor(color);
    const targets = colorTargetsRef.current.filter((target) => target.isConnected);
    if (targets.length) {
      for (const target of targets) target.style.color = color;
      commit();
      return;
    }

    if (!wrapSelectionWithStyle({ color })) return;
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection?.rangeCount) return;
    const segments = getSelectedTextSegments(editor, selection.getRangeAt(0));
    colorTargetsRef.current = [...new Set(segments
      .map(({ node }) => node.parentElement?.closest<HTMLElement>("span"))
      .filter((target): target is HTMLElement => Boolean(target)))]
      .filter((target): target is HTMLSpanElement => target instanceof HTMLSpanElement);
  }

  function applyPresetColor(color: string) {
    colorTargetsRef.current = [];
    colorPickerActiveRef.current = false;
    applyPickerColor(color);
  }

  function applyHighlightColor(color: string) {
    if (!restoreSelection()) return;
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection?.rangeCount || selection.isCollapsed) return;
    const segments = getSelectedTextSegments(editor, selection.getRangeAt(0));
    if (!segments.length) return;
    const selectedNodes = new Map<Text, Text>();
    for (const segment of [...segments].reverse()) {
      segment.node.splitText(segment.end);
      const selected = segment.start > 0 ? segment.node.splitText(segment.start) : segment.node;
      let parent = selected.parentElement;
      let highlight: HTMLElement | null = null;
      while (parent && parent !== editor) {
        if (parent.dataset.richHighlight === "true" || (parent instanceof HTMLSpanElement && parent.style.backgroundColor && parent.style.borderRadius === "2px")) {
          highlight = parent;
          break;
        }
        parent = parent.parentElement;
      }
      if (highlight) {
        highlight.dataset.richHighlight = "true";
        highlight.style.backgroundColor = color;
        highlight.style.borderRadius = "2px";
        highlight.style.padding = "0 2px";
      } else {
        const wrapper = document.createElement("span");
        wrapper.dataset.richHighlight = "true";
        wrapper.style.backgroundColor = color;
        wrapper.style.borderRadius = "2px";
        wrapper.style.padding = "0 2px";
        selected.parentNode?.insertBefore(wrapper, selected);
        wrapper.appendChild(selected);
      }
      selectedNodes.set(segment.node, selected);
    }
    selectTextSegments(segments.map((segment) => selectedNodes.get(segment.node)!).filter(Boolean));
    commit();
    setHighlightPopoverOpen(false);
  }

  function updateSpacingStyle(
    kind: "letter" | "line",
    property: "letterSpacing" | "lineHeight",
    value: string
  ) {
    const editor = editorRef.current;
    const savedRange = savedRangeRef.current;
    if (!editor || !savedRange || !editor.contains(savedRange.commonAncestorContainer)) return false;
    const selection = window.getSelection();
    if (!selection) return false;
    selection.removeAllRanges();
    selection.addRange(savedRange);
    const range = savedRange;
    if (range.collapsed) return false;
    const segments = getSelectedTextSegments(editor, range);
    if (!segments.length) return false;

    if (kind === "line") {
      const blocks = new Set<HTMLElement>();
      const selectedRootNodes = new Set<Node>();
      const blockSelector = "div, p, li, [data-rich-spacing=\"line\"]";

      for (const { node } of segments) {
        const block = node.parentElement?.closest<HTMLElement>(blockSelector);
        if (block && block !== editor && editor.contains(block)) {
          blocks.add(block);
          continue;
        }
        let rootNode: Node = node;
        while (rootNode.parentNode && rootNode.parentNode !== editor) {
          rootNode = rootNode.parentNode;
        }
        selectedRootNodes.add(rootNode);
      }

      if (selectedRootNodes.size) {
        const isBlockElement = (node: Node) =>
          node instanceof HTMLElement && (
            /^(DIV|P|UL|OL)$/.test(node.tagName) ||
            (node.tagName === "SPAN" && node.dataset.richSpacing === "line")
          );
        let inlineGroup: Node[] = [];
        const applyInlineGroup = () => {
          if (!inlineGroup.some((node) => selectedRootNodes.has(node))) {
            inlineGroup = [];
            return;
          }
          const first = inlineGroup[0];
          if (!first?.parentNode) {
            inlineGroup = [];
            return;
          }
          const block = document.createElement("span");
          block.style.display = "block";
          first.parentNode.insertBefore(block, first);
          for (const node of inlineGroup) block.appendChild(node);
          blocks.add(block);
          inlineGroup = [];
        };

        for (const node of Array.from(editor.childNodes)) {
          if (isBlockElement(node)) applyInlineGroup();
          else inlineGroup.push(node);
        }
        applyInlineGroup();
      }

      for (const block of blocks) {
        block.dataset.richSpacing = "line";
        if (block.tagName === "SPAN") block.style.display = "block";
        block.style.lineHeight = value;
      }
      selectTextSegments(segments.map(({ node }) => node));
      commit();
      return true;
    }

    const selectedNodes = new Map<Text, Text>();
    const updatedWrappers = new Set<HTMLElement>();
    for (const segment of [...segments].reverse()) {
      const parent = segment.node.parentElement;
      const existing = parent?.closest<HTMLElement>(`[data-rich-spacing="${kind}"]`);
      if (existing && editor.contains(existing) && !updatedWrappers.has(existing)) {
        const wrapperRange = document.createRange();
        wrapperRange.selectNodeContents(existing);
        const coversWrapper =
          range.compareBoundaryPoints(Range.START_TO_START, wrapperRange) <= 0 &&
          range.compareBoundaryPoints(Range.END_TO_END, wrapperRange) >= 0;
        if (coversWrapper) {
          existing.style[property] = value;
          updatedWrappers.add(existing);
          selectedNodes.set(segment.node, segment.node);
          continue;
        }
      } else if (existing && updatedWrappers.has(existing)) {
        selectedNodes.set(segment.node, segment.node);
        continue;
      }

      segment.node.splitText(segment.end);
      const selected = segment.start > 0 ? segment.node.splitText(segment.start) : segment.node;
      const wrapper = document.createElement("span");
      wrapper.dataset.richSpacing = kind;
      wrapper.style[property] = value;
      selected.parentNode?.insertBefore(wrapper, selected);
      wrapper.appendChild(selected);
      selectedNodes.set(segment.node, selected);
    }
    selectTextSegments(segments.map((segment) => selectedNodes.get(segment.node)!).filter(Boolean));
    commit();
    return true;
  }

  function applyFontFamily(value: string) {
    if (wrapSelectionWithStyle({ fontFamily: value })) setFontFamily(value);
  }

  function applyFontSize(value: string) {
    if (wrapSelectionWithStyle({ fontSize: value })) setFontSize(value);
  }

  function resetFormatting() {
    const editor = editorRef.current;
    if (!editor) return;
    const plainText = editor.innerText.replace(/\u00a0/g, " ");
    editor.innerHTML = escapeHtmlText(plainText).replace(/\r?\n/g, "<br>");
    setFontFamily("");
    setFontSize("");
    setTextAlignment("left");
    setLetterSpacing(0);
    setLineHeight(1.5);
    editor.focus();
    commit();
  }

  function handlePlainTextPaste(event: React.ClipboardEvent<HTMLDivElement>) {
    event.preventDefault();
    const editor = editorRef.current;
    const selection = window.getSelection();
    const text = event.clipboardData.getData("text/plain");
    if (!editor || !selection?.rangeCount || !text) return;
    const range = selection.getRangeAt(0);
    range.deleteContents();
    const wrapper = document.createElement("span");
    wrapper.style.fontWeight = "400";
    wrapper.style.fontStyle = "normal";
    wrapper.style.textDecoration = "none";
    wrapper.style.color = DEFAULT_TEXT_COLOR;
    const lines = text.replace(/\r\n?/g, "\n").split("\n");
    lines.forEach((line, index) => {
      if (index) wrapper.appendChild(document.createElement("br"));
      if (line) wrapper.appendChild(document.createTextNode(line));
    });
    range.insertNode(wrapper);
    range.setStartAfter(wrapper);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    savedRangeRef.current = range.cloneRange();
    commit();
    updateFormattingState();
  }

  const buttonClass = "inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-slate-600 transition-colors hover:bg-white hover:text-slate-900 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007aff]/35 active:bg-white";
  const previewText = value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {showLabel && <label className="block text-sm font-medium text-slate-800">{label}</label>}
          {label === "Título da pergunta" && (
            <span className="inline-flex">
              <button
                ref={helpTriggerRef}
                type="button"
                aria-label="Ajuda sobre a formatação do título"
                aria-expanded={helpOpen}
                aria-describedby={helpOpen ? "question-title-format-help" : undefined}
                className="inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007aff]/35"
                onClick={() => { keepHelpOpen(); setHelpOpen(true); }}
                onPointerEnter={() => { keepHelpOpen(); setHelpOpen(true); }}
                onPointerLeave={scheduleHelpClose}
                onFocus={() => setHelpOpen(true)}
                onBlur={() => setHelpOpen(false)}
              >
                <CircleHelp className="h-3.5 w-3.5" />
              </button>
            </span>
          )}
        </div>
        {helpOpen && label === "Título da pergunta" && typeof document !== "undefined" && createPortal(
          <span
            ref={helpPopoverRef}
            id="question-title-format-help"
            role="tooltip"
            style={helpPopoverStyle}
            className="fixed z-[9999] rounded-xl border border-[#e5e5ea] bg-white p-3 text-[11px] font-normal leading-4 text-[#6e6e73] shadow-[0_8px_24px_rgba(0,0,0,0.16)]"
            onPointerEnter={keepHelpOpen}
            onPointerLeave={scheduleHelpClose}
          >
            Selecione um trecho antes de ajustar tamanho ou espaçamento. O tamanho aparece na prévia do quiz; Padrão remove a formatação e mantém o texto.
          </span>,
          document.body
        )}
        <button
          type="button"
          className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007aff]/35"
          aria-expanded={!collapsed}
          aria-controls={panelId}
          title={collapsed ? "Expandir editor" : "Minimizar editor"}
          onClick={() => setCollapsed((current) => !current)}
        >
          {collapsed ? <><ChevronDown className="h-3.5 w-3.5" /> Expandir</> : <><ChevronUp className="h-3.5 w-3.5" /> Minimizar</>}
        </button>
      </div>
      {collapsed ? (
        hideCollapsedPreview ? null : (
          <div id={panelId} className="rounded-xl border border-[#e5e5ea] bg-[#f5f5f7] px-3 py-2.5 text-xs text-[#6e6e73]">
            <p className="line-clamp-2">{previewText || placeholder || "Sem texto"}</p>
          </div>
        )
      ) : (
      <div id={panelId} className="rounded-2xl border border-[#e5e5ea] bg-white shadow-sm transition-shadow focus-within:border-[#007aff]/45 focus-within:shadow-[0_0_0_4px_rgba(0,122,255,0.08)]">
        <div className="flex flex-col gap-1 rounded-t-2xl border-b border-[#e5e5ea] bg-[#f5f5f7] p-2" aria-label="Ferramentas de formatação">
          <div className="flex items-center gap-1">
            <div className="flex shrink-0 items-center rounded-xl bg-[#e8e8ed] p-0.5" role="group" aria-label="Estilo do texto">
              <button type="button" aria-pressed={activeFormatting.bold} className={`${buttonClass} ${activeFormatting.bold ? "bg-white text-slate-900 shadow-sm" : ""}`} title="Negrito" aria-label="Negrito" onMouseDown={(event) => event.preventDefault()} onClick={() => applyCommand("bold")}><Bold className="h-4 w-4" /></button>
              <button type="button" aria-pressed={activeFormatting.italic} className={`${buttonClass} ${activeFormatting.italic ? "bg-white text-slate-900 shadow-sm" : ""}`} title="Itálico" aria-label="Itálico" onMouseDown={(event) => event.preventDefault()} onClick={() => applyCommand("italic")}><Italic className="h-4 w-4" /></button>
              <button type="button" aria-pressed={activeFormatting.underline} className={`${buttonClass} ${activeFormatting.underline ? "bg-white text-slate-900 shadow-sm" : ""}`} title="Sublinhado" aria-label="Sublinhado" onMouseDown={(event) => event.preventDefault()} onClick={() => applyCommand("underline")}><Underline className="h-4 w-4" /></button>
            </div>
            <label className="flex h-9 min-w-0 flex-1 items-center gap-1 rounded-xl border border-[#e5e5ea] bg-white px-1.5 shadow-sm" title="Fonte do texto">
              <CaseSensitive className="h-4 w-4 shrink-0 text-slate-500" />
              <select value={fontFamily} aria-label="Fonte" className="min-w-0 flex-1 bg-transparent text-[11px] text-slate-700 outline-none" onMouseDown={rememberSelection} onChange={(event) => applyFontFamily(event.target.value)}>
                <option value="" disabled>Fonte</option>
                {fontFamily && !FONT_OPTIONS.some((font) => font.toLowerCase() === fontFamily.toLowerCase()) && (
                  <option value={fontFamily}>{fontFamily.split(",")[0].replace(/["']/g, "").trim()}</option>
                )}
                {FONT_OPTIONS.map((font) => <option key={font} value={font}>{font}</option>)}
              </select>
            </label>
            <button type="button" className={`${buttonClass} h-9 min-w-9 shrink-0`} title="Padrão" aria-label="Redefinir formatação padrão" onMouseDown={(event) => event.preventDefault()} onClick={resetFormatting}>
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1">
          <select value={fontSize} aria-label="Tamanho da fonte" title="Tamanho da fonte" className="h-9 max-w-[92px] rounded-xl border border-[#e5e5ea] bg-white px-2 text-[11px] text-slate-700 shadow-sm outline-none" onMouseDown={rememberSelection} onChange={(event) => applyFontSize(event.target.value)}>
            <option value="" disabled>Tamanho</option>
            {SIZE_OPTIONS.map((size) => <option key={size} value={size}>{size.replace("px", " px")}</option>)}
          </select>
          <div className="relative">
            <button
              ref={colorTriggerRef}
              type="button"
              className="flex h-9 items-center gap-1 rounded-xl border border-[#e5e5ea] bg-white px-2 shadow-sm hover:bg-slate-50"
              title="Cor do texto"
              aria-label="Cor do texto"
              aria-expanded={colorPopoverOpen}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setColorPopoverOpen((open) => !open)}
            >
              <Palette className="h-4 w-4 text-slate-600" />
              <span className="h-3 w-3 rounded-full border border-black/15" style={{ backgroundColor: DEFAULT_TEXT_COLOR }} />
            </button>
            {colorPopoverOpen && typeof document !== "undefined" && createPortal(
              <div ref={colorPopoverRef} role="dialog" aria-label="Escolher cor do texto" style={colorPopoverStyle} className="fixed z-[9999] max-h-[calc(100vh-24px)] overflow-y-auto rounded-xl border border-[#e5e5ea] bg-white p-3 text-[#1d1d1f] shadow-[0_8px_24px_rgba(0,0,0,0.16)]">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#1d1d1f]">Cor do texto</span>
                  <button type="button" aria-label="Fechar cores" className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" onClick={() => setColorPopoverOpen(false)}><X className="h-3.5 w-3.5" /></button>
                </div>
                <div className="mb-3 space-y-2 rounded-lg border border-[#e5e5ea] p-2.5">
                  <label className="block text-[11px] font-medium text-slate-600" htmlFor={`${panelId}-text-color-hex`}>Personalizar cor · HEX</label>
                  <input id={`${panelId}-text-color-hex`} type="text" inputMode="text" autoCapitalize="characters" spellCheck={false} aria-label="Cor do texto em hexadecimal" value={customHexColor.toUpperCase()} onPointerDown={rememberSelection} onChange={(event) => {
                    const next = event.target.value.trim();
                    setCustomHexColor(next);
                    if (/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(next)) {
                      const normalized = next.length === 4 ? `#${next[1]}${next[1]}${next[2]}${next[2]}${next[3]}${next[3]}` : next;
                      applyPickerColor(normalized);
                    }
                  }} placeholder="#1F2937" className="h-9 w-full rounded-md border border-[#d1d1d6] bg-white px-2.5 font-mono text-xs text-slate-800 outline-none focus:border-[#007aff] focus:ring-2 focus:ring-[#007aff]/15" />
                  <label className="flex cursor-pointer items-center justify-between text-[10px] font-medium text-slate-500">Abrir seletor visual<input type="color" aria-label="Abrir seletor visual de cores" value={/^#(?:[\da-f]{6})$/i.test(customHexColor) ? customHexColor : DEFAULT_TEXT_COLOR} className="h-7 w-8 cursor-pointer rounded border-0 bg-transparent p-0" onPointerDown={startColorPicker} onBlur={() => { colorPickerActiveRef.current = false; }} onChange={(event) => applyPickerColor(event.target.value)} /></label>
                </div>
                <p className="mb-2 text-[10px] font-medium text-slate-500">Cores padrão</p>
                <div className="grid grid-cols-5 gap-2">
                  {TEXT_COLOR_PRESETS.map(({ name, value }) => (
                    <button key={value} type="button" aria-label={`Usar cor ${name}`} title={name} className="h-7 w-7 rounded-full border border-black/10 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007aff]/50" style={{ backgroundColor: value }} onMouseDown={(event) => event.preventDefault()} onClick={() => applyPresetColor(value)} />
                  ))}
                </div>
                <button type="button" className="mt-3 w-full rounded-lg border border-[#e5e5ea] px-2.5 py-2 text-[11px] font-medium text-slate-600 hover:bg-slate-50" onMouseDown={(event) => event.preventDefault()} onClick={() => applyPresetColor(DEFAULT_TEXT_COLOR)}>Redefinir cor</button>
              </div>,
              document.body
            )}
          </div>
          <div className="relative shrink-0">
            <button ref={highlightTriggerRef} type="button" aria-label="Destacar fundo do trecho selecionado" title="Destacar fundo do trecho selecionado" aria-expanded={highlightPopoverOpen} aria-controls={`${panelId}-highlight-popover`} className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e5e5ea] bg-white text-slate-600 shadow-sm hover:bg-slate-50" onMouseDown={(event) => { event.preventDefault(); rememberSelection(); }} onClick={() => setHighlightPopoverOpen((open) => !open)}>
              <Highlighter className="h-4 w-4" />
            </button>
            {highlightPopoverOpen && typeof document !== "undefined" && createPortal(
              <div ref={highlightPopoverRef} id={`${panelId}-highlight-popover`} role="dialog" aria-label="Escolher cor de destaque" style={highlightPopoverStyle} className="fixed z-[9999] max-h-[calc(100dvh-24px)] overflow-y-auto rounded-xl border border-[#e5e5ea] bg-white p-3 text-[#1d1d1f] shadow-[0_8px_24px_rgba(0,0,0,0.16)]">
                <div className="mb-2 flex items-center justify-between"><span className="text-xs font-semibold">Cor de destaque</span><button type="button" aria-label="Fechar cores de destaque" className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" onClick={() => setHighlightPopoverOpen(false)}><X className="h-3.5 w-3.5" /></button></div>
                <div className="grid grid-cols-4 gap-2">
                  {HIGHLIGHT_COLOR_PRESETS.map(({ name, value }) => <button key={value} type="button" aria-label={`Destacar com ${name}`} title={name} className="h-8 rounded-lg border border-black/10 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007aff]/50" style={{ backgroundColor: value }} onMouseDown={(event) => event.preventDefault()} onClick={() => applyHighlightColor(value)} />)}
                </div>
                <div className="mt-3 flex items-center gap-2 border-t border-[#e5e5ea] pt-3">
                  <label className="flex min-w-0 flex-1 items-center gap-2 text-[11px] font-medium text-slate-600">Personalizar<input type="color" aria-label="Escolher cor personalizada do destaque" value={highlightCustomColor} className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0" onChange={(event) => setHighlightCustomColor(event.target.value)} /></label>
                  <button type="button" className="rounded-lg bg-slate-900 px-3 py-2 text-[11px] font-semibold text-white hover:bg-slate-700" onMouseDown={(event) => event.preventDefault()} onClick={() => applyHighlightColor(highlightCustomColor)}>Aplicar</button>
                </div>
              </div>,
              document.body
            )}
          </div>
          <div className="relative">
            <button
              ref={spacingTriggerRef}
              type="button"
              className={`${buttonClass} h-9 border border-[#e5e5ea] bg-white shadow-sm hover:bg-slate-50`}
              title="Ajustar espaçamento"
              aria-label="Ajustar espaçamento"
              aria-expanded={spacingPopoverOpen}
              aria-controls={spacingPanelId}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setSpacingPopoverOpen((open) => !open)}
            >
              <AlignHorizontalSpaceAround className="h-4 w-4" />
            </button>
            {spacingPopoverOpen && createPortal(
              <div
                ref={spacingPopoverRef}
                id={spacingPanelId}
                role="dialog"
                aria-label="Ajustar espaçamento do texto"
                style={spacingPopoverStyle}
                className="fixed z-[100] max-h-[calc(100vh-24px)] overflow-y-auto rounded-2xl border border-[#e5e5ea] bg-white p-4 text-left shadow-[0_12px_32px_rgba(0,0,0,0.16)]"
              >
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-xs font-semibold text-[#1d1d1f]">Espaçamento</h4>
                  <button
                    type="button"
                    aria-label="Fechar espaçamento"
                    className="flex h-7 w-7 items-center justify-center rounded-full text-slate-500 hover:bg-[#f5f5f7] hover:text-slate-800"
                    onClick={() => setSpacingPopoverOpen(false)}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="mb-3 text-[10px] leading-4 text-[#86868b]">Selecione um trecho antes de ajustar.</p>
                <div className="space-y-4">
                  <label className="block text-[11px] font-medium text-slate-600">
                    <span className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5"><AlignHorizontalSpaceAround className="h-3.5 w-3.5" /> Entre letras</span>
                      <span className="font-normal tabular-nums text-slate-400">{letterSpacing.toFixed(1)} px</span>
                    </span>
                    <input
                      type="range"
                      aria-label="Espaçamento entre letras"
                      min="-1"
                      max="10"
                      step="0.5"
                      value={letterSpacing}
                      className="h-4 w-full cursor-pointer accent-[#1d1d1f]"
                      onPointerDown={rememberSelection}
                      onFocus={() => { spacingControlFocusedRef.current = true; }}
                      onBlur={() => {
                        spacingControlFocusedRef.current = false;
                        commit();
                      }}
                      onPointerUp={commit}
                      onChange={(event) => {
                        const next = Number(event.target.value);
                        if (updateSpacingStyle("letter", "letterSpacing", `${next}px`)) setLetterSpacing(next);
                      }}
                    />
                  </label>
                  <label className="block text-[11px] font-medium text-slate-600">
                    <span className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5"><AlignVerticalSpaceAround className="h-3.5 w-3.5" /> Entre linhas</span>
                      <span className="font-normal tabular-nums text-slate-400">{lineHeight.toFixed(1)}</span>
                    </span>
                    <input
                      type="range"
                      aria-label="Espaçamento entre linhas"
                      min="0"
                      max="3"
                      step="0.1"
                      value={lineHeight}
                      className="h-4 w-full cursor-pointer accent-[#1d1d1f]"
                      onPointerDown={rememberSelection}
                      onFocus={() => { spacingControlFocusedRef.current = true; }}
                      onBlur={() => {
                        spacingControlFocusedRef.current = false;
                        commit();
                      }}
                      onPointerUp={commit}
                      onChange={(event) => {
                        const next = Number(event.target.value);
                        if (updateSpacingStyle("line", "lineHeight", String(next))) setLineHeight(next);
                      }}
                    />
                  </label>
                </div>
              </div>,
              document.body
            )}
          </div>
          </div>
          <div className="flex flex-wrap items-center gap-1 border-t border-[#e5e5ea] pt-1">
            <span className="mr-1 text-[10px] font-medium text-slate-500">Alinhar</span>
            {([
              ["left", "Alinhar à esquerda", AlignLeft],
              ["center", "Centralizar", AlignCenter],
              ["right", "Alinhar à direita", AlignRight],
              ["justify", "Justificar", AlignJustify],
            ] as const).map(([alignment, label, Icon]) => (
              <button
                key={alignment}
                type="button"
                aria-label={label}
                aria-pressed={textAlignment === alignment}
                title={label}
                className={`${buttonClass} ${textAlignment === alignment ? "bg-white text-slate-900 shadow-sm" : ""}`}
                onMouseDown={(event) => { event.preventDefault(); rememberSelection(); }}
                onClick={() => applyTextAlignment(alignment)}
              >
                <Icon className="h-4 w-4" />
              </button>
            ))}
            <span className="mx-1 h-5 border-l border-[#e5e5ea]" aria-hidden="true" />
            <button type="button" aria-label="Diminuir recuo" title="Diminuir recuo" className={buttonClass} onMouseDown={(event) => { event.preventDefault(); rememberSelection(); }} onClick={() => changeIndent(-1)}>
              <IndentDecrease className="h-4 w-4" />
            </button>
            <button type="button" aria-label="Aumentar recuo" title="Aumentar recuo" className={buttonClass} onMouseDown={(event) => { event.preventDefault(); rememberSelection(); }} onClick={() => changeIndent(1)}>
              <IndentIncrease className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-label={label}
          aria-multiline="true"
          data-placeholder={placeholder}
          className={`rich-text-editor__surface ${minHeight} max-h-64 min-w-0 max-w-full w-full overflow-x-hidden overflow-y-auto whitespace-pre-wrap break-words [overflow-wrap:anywhere] px-4 py-3 text-sm leading-relaxed text-[#1d1d1f] outline-none [&:empty]:before:pointer-events-none [&:empty]:before:text-[#86868b] [&:empty]:before:content-[attr(data-placeholder)]`}
          onInput={commit}
          onPaste={handlePlainTextPaste}
          onKeyUp={rememberSelection}
          onMouseUp={rememberSelection}
          onBlur={rememberSelection}
        />
      </div>
      )}
    </div>
  );
}

