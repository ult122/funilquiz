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
