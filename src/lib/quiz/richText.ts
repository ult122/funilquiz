const FONT_FAMILIES = [
  "Arial", "Calibri", "Cambria", "Candara", "Comic Sans MS", "Consolas",
  "Courier New", "Georgia", "Helvetica", "Lucida Sans", "Lucida Sans Unicode", "Palatino",
  "Segoe UI", "Tahoma", "Times New Roman", "Trebuchet MS", "Verdana",
  "serif", "sans-serif", "monospace",
];
const LEGACY_FONT_SIZES: Record<string, string> = {
  "1": "10px", "2": "12px", "3": "14px", "4": "16px",
  "5": "18px", "6": "24px", "7": "32px",
};
const SAFE_COLOR = "(?:#[\\da-f]{3,8}|rgba?\\(\\s*\\d{1,3}\\s*,\\s*\\d{1,3}\\s*,\\s*\\d{1,3}(?:\\s*,\\s*(?:0|1|0?\\.\\d+))?\\s*\\)|[a-z]{3,20})";

function normalizeTextBlocks(value: string) {
  const preservedBlocks: string[] = [];
  return value.replace(/<\/?(div|p)\b([^>]*)>/gi, (tag, rawName: string, attributes: string) => {
    const name = rawName.toLowerCase();
    const closing = tag[1] === "/";
    if (closing && preservedBlocks.at(-1) === name) {
      preservedBlocks.pop();
      return "</span>";
    }
    if (!closing && /\bdata-rich-spacing\s*=\s*["']line["']/i.test(attributes)) {
      preservedBlocks.push(name);
      const style = attributes.match(/\bstyle\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
      return `<span${safeInlineStyle(`${style};display:block`)} data-rich-spacing="line">`;
    }
    if (!closing && (/\bdata-rich-layout\s*=\s*["']block["']/i.test(attributes) || /(?:^|;)\s*(?:text-align|margin-left)\s*:/i.test(attributes.match(/\bstyle\s*=\s*["']([^"']*)["']/i)?.[1] ?? ""))) {
      preservedBlocks.push(name);
      const style = attributes.match(/\bstyle\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
      return `<span${safeInlineStyle(`${style};display:block`)} data-rich-layout="block">`;
    }
    return closing ? "" : "<br>";
  });
}

function safeInlineStyle(style: string): string {
  const safe: string[] = [];
  const decodedStyle = style
    .replace(/&quot;|&#34;|&#x22;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'");
  for (const declaration of decodedStyle.split(";")) {
    const separator = declaration.indexOf(":");
    if (separator < 0) continue;
    const property = declaration.slice(0, separator).trim().toLowerCase();
    const value = declaration.slice(separator + 1).trim();
    if ((property === "color" || property === "background-color") && new RegExp(`^${SAFE_COLOR}$`, "i").test(value)) {
      safe.push(`${property}:${value}`);
    } else if (property === "font-family") {
      const family = value.replace(/["']/g, "").split(",")[0].trim();
      if (FONT_FAMILIES.includes(family)) {
        const genericFamily = ["serif", "sans-serif", "monospace"].includes(family);
        safe.push(`font-family:${genericFamily ? family : `"${family}"`}`);
      }
    } else if (property === "font-weight" && /^(?:bold|normal|[1-9]00)$/i.test(value)) {
      safe.push(`font-weight:${value.toLowerCase()}`);
    } else if (property === "font-style" && /^(?:italic|normal)$/i.test(value)) {
      safe.push(`font-style:${value.toLowerCase()}`);
    } else if (property === "text-decoration" && /^(?:underline|none)$/i.test(value)) {
      safe.push(`text-decoration:${value.toLowerCase()}`);
    } else if (property === "font-size" && /^(?:8|9|1\d|2\d|3\d|4\d)px$/i.test(value)) {
      safe.push(`font-size:${value}`);
    } else if (property === "letter-spacing" && /^-?(?:\d+(?:\.\d+)?)px$/i.test(value)) {
      const spacing = Number.parseFloat(value);
      if (spacing >= -1 && spacing <= 10) safe.push(`letter-spacing:${value}`);
    } else if (property === "line-height" && /^(?:\d+(?:\.\d+)?)$/i.test(value)) {
      const spacing = Number.parseFloat(value);
      if (spacing >= 0 && spacing <= 3) safe.push(`line-height:${value}`);
    } else if (property === "text-align" && /^(?:left|center|right|justify)$/i.test(value)) {
      safe.push(`text-align:${value.toLowerCase()}`);
    } else if (property === "margin-left" && /^(?:\d+(?:\.\d+)?)px$/i.test(value)) {
      const indent = Number.parseFloat(value);
      if (indent >= 0 && indent <= 240) safe.push(`margin-left:${value}`);
    } else if (property === "display" && value === "block") {
      safe.push("display:block");
    } else if (property === "border" && new RegExp(`^1px solid ${SAFE_COLOR}$`, "i").test(value)) {
      safe.push(`border:${value}`);
    } else if (property === "border-radius" && /^(?:0|[1-9]|1[0-2])px$/i.test(value)) {
      safe.push(`border-radius:${value}`);
    }
  }
  return safe.length ? ` style="${safe.join(";").replace(/"/g, "&quot;")}"` : "";
}

/** Allow only the inline formatting exposed by RichTextEditor. */
export function sanitizeQuestionTitleHtml(value: string): string {
  const normalized = value
    .replace(/<\s*(script|style)\b[^>]*>[\s\S]*?<\/\s*\1\s*>/gi, "")
    .replace(/<font\b([^>]*)>([\s\S]*?)<\/font>/gi, (_match, attrs: string, content: string) => {
      const color = attrs.match(/\bcolor\s*=\s*["']?(#[\da-f]{3,8}|[a-z]{3,20})/i)?.[1];
      const family = attrs.match(/\bface\s*=\s*["']?([^"'>]+)/i)?.[1]?.trim();
      const size = attrs.match(/\bsize\s*=\s*["']?(\d)/i)?.[1];
      const declarations = [
        color ? `color:${color}` : "",
        family && FONT_FAMILIES.includes(family) ? `font-family:${family}` : "",
        size && LEGACY_FONT_SIZES[size] ? `font-size:${LEGACY_FONT_SIZES[size]}` : "",
      ].filter(Boolean).join(";");
      return declarations ? `<span style="${declarations}">${content}</span>` : content;
    });
  const normalizedBlocks = normalizeTextBlocks(normalized);

  // Process tags in order so nested formatting spans keep their own styles.
  // A non-greedy span regex stops at the inner closing tag and can drop the
  // background color when font size is applied inside a highlighted phrase.
  const output: string[] = [];
  type AllowedTag = "span" | "b" | "i" | "u" | "ul" | "ol" | "li";
  const openTags: AllowedTag[] = [];
  const tagPattern = /<\/?([a-z][\w:-]*)\b([^>]*)>/gi;
  let cursor = 0;
  let match: RegExpExecArray | null;

  function closeThrough(tag: AllowedTag) {
    const index = openTags.lastIndexOf(tag);
    if (index < 0) return;
    while (openTags.length > index) output.push(`</${openTags.pop()!}>`);
  }

  while ((match = tagPattern.exec(normalizedBlocks))) {
    output.push(normalizedBlocks.slice(cursor, match.index));
    cursor = tagPattern.lastIndex;
    const [, rawName, attributes] = match;
    const name = rawName.toLowerCase();
    const closing = match[0][1] === "/";

    if (name === "br") {
      if (!closing) output.push("<br>");
      continue;
    }
    if (name === "span" || name === "b" || name === "strong" || name === "i" || name === "em" || name === "u" || name === "ul" || name === "ol" || name === "li") {
      const tag = (name === "strong" ? "b" : name === "em" ? "i" : name) as AllowedTag;
      if (closing) {
        closeThrough(tag);
      } else {
        if (tag === "span") {
          const style = attributes.match(/\bstyle\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
          const spacing = attributes.match(/\bdata-rich-spacing\s*=\s*["'](letter|line)["']/i)?.[1]?.toLowerCase();
          const layout = attributes.match(/\bdata-rich-layout\s*=\s*["'](block)["']/i)?.[1]?.toLowerCase();
          output.push(`<span${safeInlineStyle(style)}${spacing ? ` data-rich-spacing="${spacing}"` : ""}${layout ? ` data-rich-layout="${layout}"` : ""}>`);
        } else if (tag === "ul") {
          output.push('<ul style="list-style-type:disc;padding-left:0.75rem">');
        } else if (tag === "ol") {
          output.push('<ol style="list-style-type:decimal;padding-left:0.75rem">');
        } else if (tag === "li") {
          const style = attributes.match(/\bstyle\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
          const spacing = attributes.match(/\bdata-rich-spacing\s*=\s*["'](line)["']/i)?.[1]?.toLowerCase();
          output.push(`<li${safeInlineStyle(style)}${spacing ? ` data-rich-spacing="${spacing}"` : ""}>`);
        } else {
          output.push(`<${tag}>`);
        }
        openTags.push(tag);
      }
    }
  }
  output.push(normalizedBlocks.slice(cursor));
  while (openTags.length) output.push(`</${openTags.pop()!}>`);
  return output.join("");
}
