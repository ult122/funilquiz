import type { QuizThemeConfig } from "./types";

export function getFontFamilyCss(font: QuizThemeConfig["fontFamily"]): string {
  switch (font) {
    case "serif":
      return "Georgia, Cambria, 'Times New Roman', serif";
    case "mono":
      return "var(--font-geist-mono, ui-monospace), SFMono-Regular, monospace";
    case "display":
      return "'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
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
