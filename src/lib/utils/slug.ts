export function slugify(input: string): string {
  const normalized = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return normalized || "quiz";
}

export function generateUniqueSlug(title: string): string {
  const base = slugify(title).slice(0, 40);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base}-${suffix}`;
}

export function sanitizeExternalUrl(url: string | undefined | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(trimmed);
    const normalized = hasScheme
      ? trimmed
      : `https://${trimmed.replace(/^\/\//, "")}`;
    const parsed = new URL(normalized);
    if (!hasScheme && !parsed.hostname.includes(".")) return null;
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}
