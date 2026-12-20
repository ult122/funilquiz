import type { QuizTrackingConfig } from "./types";

export function normalizeMetaPixelId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const id = value.trim();
  return /^\d{5,20}$/.test(id) ? id : null;
}

export function normalizeGoogleAdsConversionId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const id = value.trim().replace(/^AW-/i, "");
  return /^\d{6,20}$/.test(id) ? `AW-${id}` : null;
}

export function normalizeGoogleAdsConversionLabel(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const label = value.trim();
  return label.length > 0 && label.length <= 256 ? label : null;
}

export function dispatchLeadEvent(config: QuizTrackingConfig): void {
  if (typeof window === "undefined") return;

  const trackingWindow = window as Window & {
    fbq?: (...args: unknown[]) => void;
    gtag?: (...args: unknown[]) => void;
  };
  const metaPixelId = normalizeMetaPixelId(config.metaPixelId);
  const googleAdsId = normalizeGoogleAdsConversionId(config.googleAdsConversionId);
  const googleAdsLabel = normalizeGoogleAdsConversionLabel(config.googleAdsConversionLabel);

  if (metaPixelId) trackingWindow.fbq?.("track", "Lead");
  if (googleAdsId && googleAdsLabel) {
    trackingWindow.gtag?.("event", "conversion", {
      send_to: `${googleAdsId}/${googleAdsLabel}`,
    });
  }
}

export function normalizeCustomDomain(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const hostname = value.trim().toLowerCase().replace(/\.$/, "");
  if (!hostname || hostname.length > 253) return null;

  const labels = hostname.split(".");
  if (labels.length < 2) return null;
  if (
    labels.some(
      (label) =>
        label.length > 63 ||
        !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label)
    )
  ) {
    return null;
  }

  return hostname;
}
