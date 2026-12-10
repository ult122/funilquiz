import { describe, it, expect } from "vitest";
import { QUIZ_TEMPLATES } from "./templates";
import { mergeSettingsConfig, mergeThemeConfig } from "./themes";
import { generateUniqueSlug, sanitizeExternalUrl, slugify } from "@/lib/utils/slug";
import { QUESTION_TYPE_META } from "./types";
import {
  normalizeGoogleAdsConversionId,
  normalizeGoogleAdsConversionLabel,
  normalizeCustomDomain,
  normalizeMetaPixelId,
} from "./tracking";
import {
  getQuizSubdomainHostname,
  getQuizSubdomainFromPlatformHostname,
  normalizeRequestHostname,
} from "@/lib/domains/hostnames";

describe("Quiz Templates & Config", () => {
  it("possui todos os 12 tipos de perguntas documentados", () => {
    expect(Object.keys(QUESTION_TYPE_META)).toHaveLength(12);
  });

  it("templates possuem perguntas válidas e configurações completas", () => {
    expect(QUIZ_TEMPLATES.length).toBeGreaterThanOrEqual(3);
    for (const tpl of QUIZ_TEMPLATES) {
      expect(tpl.questions.length).toBeGreaterThan(0);
      expect(tpl.settings.inactivityTimeoutMinutes).toBeGreaterThanOrEqual(1);
    }
  });

  it("mescla configurações parciais com defaults de forma segura", () => {
    const mergedTheme = mergeThemeConfig({ buttonColor: "#111111" });
    expect(mergedTheme.buttonColor).toBe("#111111");
    expect(mergedTheme.backgroundColor).toBeTruthy();

    const mergedSettings = mergeSettingsConfig({ autoAdvance: false });
    expect(mergedSettings.autoAdvance).toBe(false);
    expect(mergedSettings.privacy.consentText).toBeTruthy();
    expect(mergedSettings.tracking.metaPixelId).toBe("");
    expect(mergedSettings.breakdowns).toEqual([]);

    const breakdown = {
      id: "intro-screen",
      title: "Informação importante",
      description: "Leia antes de continuar.",
      imageUrl: null,
      buttonText: "Continuar",
      afterQuestionId: "question-1",
      flowPosition: { x: 420, y: 180 },
    };
    expect(
      mergeSettingsConfig({ breakdowns: [breakdown] }).breakdowns
    ).toEqual([breakdown]);
  });

  it("valida IDs e rótulos dos pixels antes de gerar scripts", () => {
    expect(normalizeMetaPixelId(" 123456789012345 ")).toBe("123456789012345");
    expect(normalizeMetaPixelId("123abc")).toBeNull();
    expect(normalizeGoogleAdsConversionId("aw-123456789")).toBe("AW-123456789");
    expect(normalizeGoogleAdsConversionId("AW-123abc")).toBeNull();
    expect(normalizeGoogleAdsConversionLabel("Ab/c-123")).toBe("Ab/c-123");
    expect(normalizeGoogleAdsConversionLabel("")).toBeNull();
    expect(normalizeCustomDomain(" Quiz.Example.com. ")).toBe(
      "quiz.example.com"
    );
    expect(normalizeCustomDomain("https://quiz.example.com")).toBeNull();
    expect(normalizeCustomDomain("quiz")).toBeNull();
  });
});

describe("Slug & URL Sanitization", () => {
  it("gera slugs limpos sem acentos ou caracteres inválidos", () => {
    expect(slugify("Diagnóstico de Vendas & Conversão!")).toBe(
      "diagnostico-de-vendas-conversao"
    );
    expect(generateUniqueSlug("Meu Quiz")).toMatch(/^meu-quiz-[a-z0-9]{5}$/);
  });

  it("normaliza hosts e resolve o subdomínio de um quiz", () => {
    expect(normalizeRequestHostname("Quiz.Example.com:443")).toBe(
      "quiz.example.com"
    );
    expect(normalizeRequestHostname("localhost:3000")).toBe("localhost");
    expect(
      getQuizSubdomainHostname("diagnostico", "quizzes.example.com")
    ).toBe("diagnostico.quizzes.example.com");
    expect(
      getQuizSubdomainFromPlatformHostname(
        "diagnostico.other.quizzes.example.com",
        "quizzes.example.com"
      )
    ).toBeNull();
    expect(
      getQuizSubdomainFromPlatformHostname(
        "diagnostico.example.com",
        "example.com"
      )
    ).toBe("diagnostico");
  });

  it("aceita URLs externas http/https e bloqueia esquemas inseguros", () => {
    expect(sanitizeExternalUrl("https://pay.hotmart.com/xyz")).toBe(
      "https://pay.hotmart.com/xyz"
    );
    expect(sanitizeExternalUrl("https://wa.me/5511999999999")).toBe(
      "https://wa.me/5511999999999"
    );
    expect(sanitizeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeExternalUrl("not-a-url")).toBeNull();
  });
});
