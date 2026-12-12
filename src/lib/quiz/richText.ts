const FONT_FAMILIES = [
  "Arial", "Arial Black", "Comic Sans MS", "Courier New", "Georgia",
  "Garamond", "Impact", "Palatino", "Tahoma", "Times New Roman",
  "Trebuchet MS", "Verdana", "system-ui", "serif", "sans-serif", "monospace",
];
const LEGACY_FONT_SIZES: Record<string, string> = {
  "1": "10px", "2": "12px", "3": "14px", "4": "16px",
  "5": "18px", "6": "24px", "7": "32px",
};
const SAFE_COLOR = "(?:#[\\da-f]{3,8}|rgba?\\(\\s*\\d{1,3}\\s*,\\s*\\d{1,3}\\s*,\\s*\\d{1,3}(?:\\s*,\\s*(?:0|1|0?\\.\\d+))?\\s*\\)|[a-z]{3,20})";

function safeInlineStyle(style: string): string {
  const safe: string[] = [];
  for (const declaration of style.split(";")) {
    const separator = declaration.indexOf(":");
    if (separator < 0) continue;
    const property = declaration.slice(0, separator).trim().toLowerCase();
    const value = declaration.slice(separator + 1).trim();
    if ((property === "color" || property === "background-color") && new RegExp(`^${SAFE_COLOR}$`, "i").test(value)) {
      safe.push(`${property}:${value}`);
    } else if (property === "font-family") {
      const family = value.replace(/["']/g, "").split(",")[0].trim();
      if (FONT_FAMILIES.includes(family)) safe.push(`font-family:${family}`);
    } else if (property === "font-size" && /^(?:8|9|1\d|2\d|3\d|4\d)px$/i.test(value)) {
      safe.push(`font-size:${value}`);
    } else if (property === "letter-spacing" && /^-?(?:\d+(?:\.\d+)?)px$/i.test(value)) {
      const spacing = Number.parseFloat(value);
      if (spacing >= -1 && spacing <= 10) safe.push(`letter-spacing:${value}`);
    } else if (property === "line-height" && /^(?:\d+(?:\.\d+)?)$/i.test(value)) {
      const spacing = Number.parseFloat(value);
      if (spacing >= 1 && spacing <= 3) safe.push(`line-height:${value}`);
    } else if (property === "border" && new RegExp(`^1px solid ${SAFE_COLOR}$`, "i").test(value)) {
      safe.push(`border:${value}`);
    } else if (property === "border-radius" && /^(?:0|[1-9]|1[0-2])px$/i.test(value)) {
      safe.push(`border-radius:${value}`);
    } else if (property === "padding" && /^(?:0px|1px) 3px$/i.test(value)) {
      safe.push(`padding:${value}`);
    }
  }
  return safe.length ? ` style="${safe.join(";")}"` : "";
}

/** Allow only the inline formatting exposed by RichTextEditor. */
export function sanitizeQuestionTitleHtml(value: string): string {
  return value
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
    })
    .replace(/<(?:div|p)\b[^>]*>/gi, "<br>")
    .replace(/<\/(?:div|p)\s*>/gi, "")
    .replace(/<span\b([^>]*)>([\s\S]*?)<\/span>/gi, (_match, attrs: string, content: string) => {
      const style = attrs.match(/\bstyle\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
      const safeContent = sanitizeQuestionTitleHtml(content);
      return `<span${safeInlineStyle(style)}>${safeContent}</span>`;
    })
    .replace(/<(\/?)\s*(b|strong|i|em|u|br)\s*[^>]*>/gi, (_tag, close: string, name: string) => {
      const tag = name.toLowerCase();
      if (tag === "br") return "<br>";
      const normalized = tag === "strong" ? "b" : tag === "em" ? "i" : tag;
      return `<${close}${normalized}>`;
    })
    .replace(/<(?!\/?(?:b|i|u|br|span)\b)[^>]*>/gi, "");
}
