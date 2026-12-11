const FONT_FAMILIES = ["Arial", "Georgia", "Verdana", "Trebuchet MS", "Courier New", "Impact"];

/** Keep only the inline formatting the quiz title editor can create. */
export function sanitizeQuestionTitleHtml(value: string): string {
  return value
    .replace(/<font\b([^>]*)>([\s\S]*?)<\/font>/gi, (_match, attrs: string, content: string) => {
      const color = attrs.match(/color\s*=\s*["']?(#[\da-f]{3,8}|[a-z]{3,20})/i)?.[1];
      const family = attrs.match(/face\s*=\s*["']?([^"'>]+)/i)?.[1]?.trim();
      const declarations = [color ? `color:${color}` : "", family && FONT_FAMILIES.includes(family) ? `font-family:${family}` : ""].filter(Boolean).join(";");
      return declarations ? `<span style="${declarations}">${content}</span>` : content;
    })
    .replace(/<(\/?)\s*(b|strong|i|em|u|br)\s*[^>]*>/gi, (_tag, close: string, name: string) => {
      const tag = name.toLowerCase();
      if (tag === "br") return "<br>";
      const normalized = tag === "strong" ? "b" : tag === "em" ? "i" : tag;
      return `<${close}${normalized}>`;
    })
    .replace(/<span\b([^>]*)>([\s\S]*?)<\/span>/gi, (_match, attrs: string, content: string) => {
      const style = attrs.match(/style\s*=\s*["']([^"']*)["']/i)?.[1] ?? "";
      const color = style.match(/(?:^|;)\s*color\s*:\s*(#[\da-f]{3,8}|[a-z]{3,20})\s*(?:;|$)/i)?.[1];
      const family = style.match(/font-family\s*:\s*["']?([^;'",]+)["']?/i)?.[1]?.trim();
      const safeColor = color ? `color:${color};` : "";
      const safeFamily = family && FONT_FAMILIES.includes(family) ? `font-family:${family};` : "";
      const safeContent = sanitizeQuestionTitleHtml(content);
      return safeColor || safeFamily ? `<span style="${safeColor}${safeFamily}">${safeContent}</span>` : safeContent;
    })
    .replace(/<(?!\/?(?:b|i|u|br|span)\b)[^>]*>/gi, "");
}
