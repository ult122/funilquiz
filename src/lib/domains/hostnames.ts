import { normalizeCustomDomain } from "@/lib/quiz/tracking";

export function normalizeRequestHostname(value: string | null): string | null {
  if (!value) return null;

  try {
    const hostname = new URL(`http://${value}`).hostname
      .toLowerCase()
      .replace(/^\[|\]$/g, "")
      .replace(/\.$/, "");

    return (
      normalizeCustomDomain(hostname) ??
      (hostname === "localhost" || hostname === "127.0.0.1" ? hostname : null)
    );
  } catch {
    return null;
  }
}

export function getPlatformDomain(): string | null {
  return normalizeCustomDomain(process.env.PLATFORM_DOMAIN);
}

export function getQuizSubdomainHostname(
  subdomain: string,
  platformDomain: string | null = getPlatformDomain()
): string | null {
  if (!platformDomain) return null;
  return `${subdomain}.${platformDomain}`;
}

export function isPlatformSubdomain(
  hostname: string,
  platformDomain: string | null = getPlatformDomain()
): boolean {
  return Boolean(platformDomain && hostname.endsWith(`.${platformDomain}`));
}

export function isReservedPlatformHostname(
  hostname: string,
  platformDomain: string | null = getPlatformDomain()
): boolean {
  return Boolean(
    platformDomain &&
      (hostname === platformDomain || hostname.endsWith(`.${platformDomain}`))
  );
}

export function getQuizSubdomainFromPlatformHostname(
  hostname: string,
  platformDomain: string | null = getPlatformDomain()
): string | null {
  if (!platformDomain || !isPlatformSubdomain(hostname, platformDomain)) {
    return null;
  }

  const label = hostname.slice(0, -(platformDomain.length + 1));
  if (!label || label.includes(".") || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label)) {
    return null;
  }

  return label;
}
