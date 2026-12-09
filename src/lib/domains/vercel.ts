export interface VercelDomainChallenge {
  domain: string;
  type: string;
  value: string;
  reason?: string;
}

export interface VercelDomainResponse {
  name?: string;
  verified?: boolean;
  verification?: VercelDomainChallenge[];
  error?: { message?: string };
}

type VercelMethod = "add" | "verify" | "remove";

export interface VercelApiResult {
  ok: boolean;
  status: number;
  data: VercelDomainResponse;
}

export function isVercelDomainsConfigured(): boolean {
  return Boolean(
    process.env.VERCEL_ACCESS_TOKEN && process.env.VERCEL_PROJECT_ID
  );
}

export async function requestVercelDomain(
  method: VercelMethod,
  hostname: string
): Promise<VercelApiResult> {
  const token = process.env.VERCEL_ACCESS_TOKEN;
  const projectId = process.env.VERCEL_PROJECT_ID;
  if (!token || !projectId) {
    throw new Error(
      "Configure VERCEL_ACCESS_TOKEN e VERCEL_PROJECT_ID no ambiente do servidor."
    );
  }

  const project = encodeURIComponent(projectId);
  const domain = encodeURIComponent(hostname);
  const path =
    method === "add"
      ? `/v10/projects/${project}/domains`
      : `/v9/projects/${project}/domains/${domain}${
          method === "verify" ? "/verify" : ""
        }`;
  const url = new URL(`https://api.vercel.com${path}`);
  const teamId = process.env.VERCEL_TEAM_ID;
  if (teamId) url.searchParams.set("teamId", teamId);

  const response = await fetch(url, {
    method: method === "add" ? "POST" : method === "verify" ? "POST" : "DELETE",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(method === "add" ? { "Content-Type": "application/json" } : {}),
    },
    ...(method === "add" ? { body: JSON.stringify({ name: hostname }) } : {}),
    cache: "no-store",
  });

  const data = (await response.json().catch(() => ({}))) as VercelDomainResponse;
  return { ok: response.ok, status: response.status, data };
}
