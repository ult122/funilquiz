import "server-only";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { getSupabaseServiceRoleKey } from "@/lib/supabase/env";

export const MCP_SCOPES = ["quiz:read", "quiz:write"] as const;
export type McpScope = (typeof MCP_SCOPES)[number];

export interface McpAccessClaims {
  sub: string;
  iss: string;
  aud: string;
  scope: string;
  iat: number;
  exp: number;
}

export function getMcpIssuer(request?: Request) {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "");
  if (configured) return configured;
  return request ? new URL(request.url).origin : "http://localhost:3000";
}

export function getMcpResource(request?: Request, quizId?: string) {
  return `${getMcpIssuer(request)}/api/mcp${quizId ? `/${quizId}` : ""}`;
}

export function isValidMcpResource(resource: string, request?: Request) {
  try {
    const url = new URL(resource);
    const issuer = new URL(getMcpIssuer(request));
    return url.origin === issuer.origin && /^\/api\/mcp\/[0-9a-f-]{36}$/i.test(url.pathname) && !url.search && !url.hash;
  } catch {
    return false;
  }
}

function getSigningSecret() {
  return process.env.MCP_OAUTH_SECRET || getSupabaseServiceRoleKey();
}

function toBase64Url(value: string | Buffer) {
  return Buffer.from(value).toString("base64url");
}

function sign(value: string) {
  return createHmac("sha256", getSigningSecret()).update(value).digest("base64url");
}

export function randomOpaqueToken() {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function verifyPkce(verifier: string, challenge: string) {
  const digest = createHash("sha256").update(verifier).digest("base64url");
  const expected = Buffer.from(challenge);
  const actual = Buffer.from(digest);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

export function createMcpAccessToken(claims: Omit<McpAccessClaims, "iss" | "iat">) {
  const now = Math.floor(Date.now() / 1000);
  const payload: McpAccessClaims = {
    ...claims,
    iss: getMcpIssuer(),
    iat: now,
  };
  const body = `${toBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${toBase64Url(JSON.stringify(payload))}`;
  return `${body}.${sign(body)}`;
}

export function verifyMcpAccessToken(token: string, expectedResource: string): McpAccessClaims | null {
  const [header, payloadPart, signature, extra] = token.split(".");
  if (!header || !payloadPart || !signature || extra) return null;
  const body = `${header}.${payloadPart}`;
  const expectedSignature = Buffer.from(sign(body));
  const receivedSignature = Buffer.from(signature);
  if (expectedSignature.length !== receivedSignature.length || !timingSafeEqual(expectedSignature, receivedSignature)) return null;

  try {
    const parsedHeader = JSON.parse(Buffer.from(header, "base64url").toString("utf8")) as { alg?: string };
    const claims = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8")) as McpAccessClaims;
    const now = Math.floor(Date.now() / 1000);
    if (parsedHeader.alg !== "HS256" || claims.iss !== getMcpIssuer() || claims.aud !== expectedResource || claims.exp <= now || !claims.sub) return null;
    return claims;
  } catch {
    return null;
  }
}
