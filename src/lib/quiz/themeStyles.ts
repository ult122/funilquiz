import type { QuizThemeConfig } from "./types";

export function getAutoContrastColors(background: string) {
  const match = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(background);
  if (!match) return { textColor: "#111827", mutedTextColor: "#4b5563", buttonColor: "#111827", buttonTextColor: "#ffffff" };
  const channels = match.slice(1).map((value) => Number.parseInt(value, 16) / 255).map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return luminance < 0.4
    ? { textColor: "#ffffff", mutedTextColor: "#d1d5db", buttonColor: "#ffffff", buttonTextColor: "#111827" }
    : { textColor: "#111827", mutedTextColor: "#4b5563", buttonColor: "#111827", buttonTextColor: "#ffffff" };
}

export function getFontFamilyCss(font: QuizThemeConfig["fontFamily"]): string {
  switch (font) {
    case "serif":
      return "Georgia, Cambria, 'Times New Roman', serif";
    case "mono":
      return "var(--font-geist-mono, ui-monospace), SFMono-Regular, monospace";
    case "display":
      return "'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
    case "rounded":
      return "'Arial Rounded MT Bold', 'Nunito', system-ui, sans-serif";
    case "humanist":
      return "'Aptos', 'Segoe UI', sans-serif";
    case "slab":
      return "'Rockwell', 'Roboto Slab', Georgia, serif";
    case "condensed":
      return "'Arial Narrow', 'Roboto Condensed', sans-serif";
    case "arial":
      return "Arial, Helvetica, sans-serif";
    case "verdana":
      return "Verdana, Geneva, sans-serif";
    case "tahoma":
      return "Tahoma, Geneva, sans-serif";
    case "trebuchet":
      return "'Trebuchet MS', sans-serif";
    case "palatino":
      return "Palatino, 'Palatino Linotype', serif";
    case "garamond":
      return "Garamond, 'Times New Roman', serif";
    case "times":
      return "'Times New Roman', Times, serif";
    case "courier":
      return "'Courier New', Courier, monospace";
    case "impact":
      return "Impact, Haettenschweiler, sans-serif";
    case "comic":
      return "'Comic Sans MS', 'Comic Sans', cursive";
    case "luxury":
      return "'Bodoni MT', Didot, 'Baskerville', 'Times New Roman', serif";
    case "sans":
    default:
      return '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", "Helvetica Neue", Arial, ui-sans-serif, sans-serif';
  }
}

export function getBorderRadiusPx(radius: QuizThemeConfig["borderRadius"]): string {
  switch (radius) {
    case "none":
      return "0px";
    case "sm":
      return "6px";
    case "md":
      return "12px";
    case "lg":
      return "18px";
    case "full":
      return "9999px";
  }
}

export function getCardRadiusPx(radius: QuizThemeConfig["borderRadius"]): string {
  if (radius === "full") return "24px";
  return getBorderRadiusPx(radius);
}

export function getTextSizeClasses(size: QuizThemeConfig["textSize"]) {
  switch (size) {
    case "sm":
      return {
        title: "text-xl sm:text-2xl",
        description: "text-sm",
        option: "text-sm",
      };
    case "lg":
      return {
        title: "text-2xl sm:text-4xl",
        description: "text-base sm:text-lg",
        option: "text-base sm:text-lg",
      };
    case "md":
    default:
      return {
        title: "text-2xl sm:text-3xl",
        description: "text-sm sm:text-base",
        option: "text-sm sm:text-base",
      };
  }
}

export function getSpacingClass(spacing: QuizThemeConfig["spacing"]): string {
  switch (spacing) {
    case "compact":
      return "p-4 sm:p-6 space-y-3";
    case "spacious":
      return "p-6 sm:p-10 space-y-6";
    case "comfortable":
    default:
      return "p-5 sm:p-8 space-y-4";
  }
}
