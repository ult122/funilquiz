import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  getQuizSubdomainFromPlatformHostname,
} from "@/lib/domains/hostnames";
import { mergeSettingsConfig, mergeThemeConfig } from "./themes";
import type { PublishedQuizSnapshot, QuizOption, QuizQuestion } from "./types";
import { getQuizOwnerFeatures } from "@/lib/billing/entitlements";

export async function getPublishedQuizBySlug(
  slug: string,
  options?: { preview?: boolean }
): Promise<{ snapshot: PublishedQuizSnapshot | null; isPreview: boolean }> {
  if (options?.preview) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: draftQuiz } = await supabase
        .from("quizzes")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();

      if (draftQuiz) {
        const { data: qRows } = await supabase
          .from("quiz_questions")
          .select("*")
          .eq("quiz_id", draftQuiz.id)
          .order("position", { ascending: true });

        const qIds = (qRows ?? []).map((q) => q.id);
        let optRows: QuizOption[] = [];
        if (qIds.length > 0) {
          const { data: opts } = await supabase
            .from("quiz_options")
            .select("*")
            .in("question_id", qIds)
            .order("position", { ascending: true });
          optRows = (opts ?? []) as QuizOption[];
        }

        const optMap = new Map<string, QuizOption[]>();
        for (const opt of optRows) {
          const arr = optMap.get(opt.question_id) ?? [];
          arr.push(opt);
          optMap.set(opt.question_id, arr);
        }

        const questions: QuizQuestion[] = (qRows ?? []).map((q) => ({
          ...q,
          validation_config: q.validation_config ?? {},
          appearance_config: q.appearance_config ?? {},
          behavior_config: q.behavior_config ?? {},
          options: optMap.get(q.id) ?? [],
        }));

        return {
          isPreview: true,
          snapshot: {
            quizId: draftQuiz.id,
            versionId: "preview",
            versionNumber: 0,
            title: draftQuiz.title,
            slug: draftQuiz.slug,
            description: draftQuiz.description,
            theme: mergeThemeConfig(draftQuiz.theme_config),
            settings: mergeSettingsConfig(draftQuiz.settings_config),
            questions,
            publishedAt: new Date().toISOString(),
          },
        };
      }

    }
  }

  const admin = createAdminClient();
  const { data: quiz, error: quizError } = await admin
    .from("quizzes")
    .select("id, published_version_id, status")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (quizError) {
    console.error("Failed to load published quiz from Supabase.", {
      slug,
      code: quizError.code,
      message: quizError.message,
    });
    throw new Error("Não foi possível carregar o quiz publicado.");
  }

  if (!quiz || !quiz.published_version_id) {
    console.warn("Published quiz or version pointer was not found.", {
      slug,
      quizFound: Boolean(quiz),
      hasPublishedVersion: Boolean(quiz?.published_version_id),
    });
    return { snapshot: null, isPreview: false };
  }

  const { data: version, error: versionError } = await admin
    .from("quiz_versions")
    .select("id, version_number, snapshot, published_at")
    .eq("id", quiz.published_version_id)
    .single();

  if (versionError) {
    console.error("Failed to load published quiz version from Supabase.", {
      slug,
      versionId: quiz.published_version_id,
      code: versionError.code,
      message: versionError.message,
    });
    throw new Error("Não foi possível carregar a versão publicada do quiz.");
  }

  if (!version || !version.snapshot) {
    console.error("Published quiz version has no snapshot.", {
      slug,
      versionId: quiz.published_version_id,
    });
    return { snapshot: null, isPreview: false };
  }

  const raw = version.snapshot as Omit<PublishedQuizSnapshot, "versionId">;
  const features = await getQuizOwnerFeatures(quiz.id);
  const settings = mergeSettingsConfig(raw.settings);
  if (!features.trackingPixels) {
    settings.tracking = {
      metaPixelId: "",
      googleAdsConversionId: "",
      googleAdsConversionLabel: "",
    };
  }
  return {
    isPreview: false,
    snapshot: {
      ...raw,
      versionId: version.id,
      versionNumber: version.version_number,
      theme: mergeThemeConfig(raw.theme),
      settings,
      publishedAt: version.published_at,
    },
  };
}

export async function getPublishedQuizByHostname(hostname: string) {
  const subdomain = getQuizSubdomainFromPlatformHostname(hostname);
  const admin = createAdminClient();

  if (subdomain) {
    const { data: quiz, error } = await admin
      .from("quizzes")
      .select("slug, id")
      .eq("subdomain", subdomain)
      .eq("status", "published")
      .maybeSingle();

    if (error) {
      console.error("Failed to resolve platform subdomain.", {
        hostname,
        code: error.code,
        message: error.message,
      });
      throw new Error("Não foi possível localizar o quiz deste subdomínio.");
    }

    if (!quiz) return null;
    const features = await getQuizOwnerFeatures(quiz.id);
    return features.customDomain ? getPublishedQuizBySlug(quiz.slug) : null;
  }

  const { data: domain, error: domainError } = await admin
    .from("quiz_domains")
    .select("quiz_id")
    .eq("hostname", hostname)
    .eq("status", "active")
    .maybeSingle();

  if (domainError) {
    console.error("Failed to resolve custom quiz domain.", {
      hostname,
      code: domainError.code,
      message: domainError.message,
    });
    throw new Error("Não foi possível localizar o quiz deste domínio.");
  }
  if (!domain) return null;

  const { data: quiz, error: quizError } = await admin
    .from("quizzes")
    .select("slug, id")
    .eq("id", domain.quiz_id)
    .eq("status", "published")
    .maybeSingle();

  if (quizError) {
    console.error("Failed to load quiz for custom domain.", {
      hostname,
      quizId: domain.quiz_id,
      code: quizError.code,
      message: quizError.message,
    });
    throw new Error("Não foi possível carregar o quiz deste domínio.");
  }

  if (!quiz) return null;
  const features = await getQuizOwnerFeatures(quiz.id);
  return features.customDomain ? getPublishedQuizBySlug(quiz.slug) : null;
}
