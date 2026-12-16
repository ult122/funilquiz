import type { QuizSettingsConfig, QuizThemeConfig } from "./types";

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  theme: QuizThemeConfig;
}

export const DEFAULT_THEME_CONFIG: QuizThemeConfig = {
  presetId: "minimal-clean",
  backgroundColor: "#f8fafc",
  surfaceColor: "#ffffff",
  textColor: "#0f172a",
  mutedTextColor: "#64748b",
  autoTextContrast: false,
  buttonColor: "#2563eb",
  buttonTextColor: "#ffffff",
  accentColor: "#3b82f6",
  borderColor: "#e2e8f0",
  fontFamily: "luxury",
  textSize: "md",
  borderRadius: "lg",
  borderWidth: "1",
  spacing: "comfortable",
  optionStyle: "card",
  questionLayout: "centered",
  logoUrl: null,
  coverImageUrl: null,
  progressStyle: "bar",
  progressColor: "#2563eb",
};

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "minimal-clean",
    name: "Minimal Clean",
    description: "Claro, limpo e focado em legibilidade",
    theme: DEFAULT_THEME_CONFIG,
  },
  {
    id: "indigo-conversion",
    name: "Índigo Conversão",
    description: "Contraste moderno para funis e lançamentos",
    theme: {
      ...DEFAULT_THEME_CONFIG,
      presetId: "indigo-conversion",
      backgroundColor: "#eef2ff",
      surfaceColor: "#ffffff",
      textColor: "#1e1b4b",
      mutedTextColor: "#4f46e5",
      buttonColor: "#4f46e5",
      buttonTextColor: "#ffffff",
      accentColor: "#6366f1",
      borderColor: "#c7d2fe",
      progressColor: "#4f46e5",
      optionStyle: "bordered",
    },
  },
  {
    id: "emerald-trust",
    name: "Esmeralda Confiança",
    description: "Ideal para saúde, bem-estar e consultorias",
    theme: {
      ...DEFAULT_THEME_CONFIG,
      presetId: "emerald-trust",
      backgroundColor: "#ecfdf5",
      surfaceColor: "#ffffff",
      textColor: "#064e3b",
      mutedTextColor: "#047857",
      buttonColor: "#059669",
      buttonTextColor: "#ffffff",
      accentColor: "#10b981",
      borderColor: "#a7f3d0",
      progressColor: "#059669",
      borderRadius: "full",
      optionStyle: "pill",
    },
  },
  {
    id: "dark-executive",
    name: "Dark Executivo",
    description: "Visual premium escuro de alto contraste",
    theme: {
      ...DEFAULT_THEME_CONFIG,
      presetId: "dark-executive",
      backgroundColor: "#09090b",
      surfaceColor: "#18181b",
      textColor: "#fafafa",
      mutedTextColor: "#a1a1aa",
      buttonColor: "#f59e0b",
      buttonTextColor: "#09090b",
      accentColor: "#fbbf24",
      borderColor: "#27272a",
      progressColor: "#f59e0b",
      optionStyle: "bordered",
    },
  },
  {
    id: "coral-energy",
    name: "Coral Energia",
    description: "Vibrante para e-commerce e produtos digitais",
    theme: {
      ...DEFAULT_THEME_CONFIG,
      presetId: "coral-energy",
      backgroundColor: "#fff1f2",
      surfaceColor: "#ffffff",
      textColor: "#4c0519",
      mutedTextColor: "#9f1239",
      buttonColor: "#e11d48",
      buttonTextColor: "#ffffff",
      accentColor: "#f43f5e",
      borderColor: "#fecdd3",
      progressColor: "#e11d48",
      borderRadius: "md",
      optionStyle: "card",
    },
  },
];

export const DEFAULT_SETTINGS_CONFIG: QuizSettingsConfig = {
  autoAdvance: true,
  allowBackNavigation: true,
  inactivityTimeoutMinutes: 30,
  welcome: {
    enabled: true,
    title: "Descubra a melhor solução para você em menos de 1 minuto",
    description: "Responda algumas perguntas rápidas para receber uma recomendação personalizada.",
    buttonText: "Começar agora",
    imageUrl: null,
    showQuestionCount: true,
  },
  ending: {
    title: "Obrigado por responder!",
    description: "Suas respostas foram registradas com sucesso.",
    imageUrl: null,
    buttonText: "Continuar",
    redirectUrl: "",
    autoRedirect: false,
    redirectDelaySeconds: 3,
    showButton: false,
  },
  report: {
    enabled: false,
    categories: [],
  },
  breakdowns: [],
  privacy: {
    enabled: true,
    consentText:
      "Concordo com o uso dos meus dados para receber o resultado deste quiz e comunicações relacionadas.",
    privacyPolicyUrl: "",
    requireConsent: false,
    retentionDays: 180,
  },
  tracking: {
    metaPixelId: "",
    googleAdsConversionId: "",
    googleAdsConversionLabel: "",
  },
  domain: {
    hostname: "",
  },
};

export function mergeThemeConfig(partial?: Partial<QuizThemeConfig> | null): QuizThemeConfig {
  return {
    ...DEFAULT_THEME_CONFIG,
    ...(partial ?? {}),
  };
}

export function mergeSettingsConfig(
  partial?: Partial<QuizSettingsConfig> | null
): QuizSettingsConfig {
  return {
    ...DEFAULT_SETTINGS_CONFIG,
    ...(partial ?? {}),
    welcome: {
      ...DEFAULT_SETTINGS_CONFIG.welcome,
      ...(partial?.welcome ?? {}),
    },
    ending: {
      ...DEFAULT_SETTINGS_CONFIG.ending,
      ...(partial?.ending ?? {}),
    },
    report: {
      ...DEFAULT_SETTINGS_CONFIG.report,
      ...(partial?.report ?? {}),
      categories:
        partial?.report?.categories ??
        DEFAULT_SETTINGS_CONFIG.report.categories,
    },
    breakdowns: Array.isArray(partial?.breakdowns)
      ? partial.breakdowns.filter(
          (screen) =>
            typeof screen?.id === "string" &&
            typeof screen.title === "string" &&
            typeof screen.description === "string" &&
            (typeof screen.imageUrl === "string" || screen.imageUrl === null) &&
            typeof screen.buttonText === "string" &&
            (typeof screen.afterQuestionId === "string" ||
              screen.afterQuestionId === null)
        )
      .map((screen) => {
        const { flowPosition, ...rest } = screen;
        return flowPosition &&
          Number.isFinite(flowPosition.x) &&
          Number.isFinite(flowPosition.y)
          ? { ...rest, flowPosition }
          : rest;
      })
      : DEFAULT_SETTINGS_CONFIG.breakdowns,
    privacy: {
      ...DEFAULT_SETTINGS_CONFIG.privacy,
      ...(partial?.privacy ?? {}),
    },
    tracking: {
      ...DEFAULT_SETTINGS_CONFIG.tracking,
      ...(partial?.tracking ?? {}),
    },
    domain: {
      ...DEFAULT_SETTINGS_CONFIG.domain,
      ...(partial?.domain ?? {}),
    },
  };
}
