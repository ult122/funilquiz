import { createMcpAccessToken, isValidMcpResource, hashToken, randomOpaqueToken, verifyPkce } from "@/lib/mcp/oauth";
import { createAdminClient } from "@/lib/supabase/admin";

function oauthError(error: string, status = 400) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
}

async function issueToken(userId: string, clientId: string, scope: string, resource: string) {
  const admin = createAdminClient();
  const now = Math.floor(Date.now() / 1000);
  const expiresIn = 3600;
  const accessToken = createMcpAccessToken({
    sub: userId,
    aud: resource,
    scope,
    exp: now + expiresIn,
  });
  const refreshToken = randomOpaqueToken();
  const { error } = await admin.from("mcp_oauth_refresh_tokens").insert({
    token_hash: hashToken(refreshToken),
    user_id: userId,
    client_id: clientId,
    scope,
    resource,
    expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  });
  if (error) throw error;
  return { access_token: accessToken, token_type: "Bearer", expires_in: expiresIn, refresh_token: refreshToken, scope };
}

export async function POST(request: Request) {
  const form = await request.formData();
  const grantType = String(form.get("grant_type") ?? "");
  const clientId = String(form.get("client_id") ?? "");
  const admin = createAdminClient();
  const resource = String(form.get("resource") ?? "");
  if (!isValidMcpResource(resource, request)) return oauthError("invalid_target");

  if (grantType === "authorization_code") {
    const code = String(form.get("code") ?? "");
    const redirectUri = String(form.get("redirect_uri") ?? "");
    const verifier = String(form.get("code_verifier") ?? "");
    if (!code || !clientId || !redirectUri || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return oauthError("invalid_request");

    const { data: codeRow } = await admin.from("mcp_oauth_codes")
      .select("code_hash, user_id, client_id, redirect_uri, code_challenge, scope, resource, expires_at, used_at")
      .eq("code_hash", hashToken(code)).maybeSingle();
    if (!codeRow || codeRow.used_at || new Date(codeRow.expires_at).getTime() <= Date.now() || codeRow.client_id !== clientId || codeRow.redirect_uri !== redirectUri || codeRow.resource !== resource || !verifyPkce(verifier, codeRow.code_challenge)) {
      return oauthError("invalid_grant");
    }

    const { data: consumedCode } = await admin.from("mcp_oauth_codes").update({ used_at: new Date().toISOString() })
      .eq("code_hash", codeRow.code_hash).is("used_at", null).gt("expires_at", new Date().toISOString()).select("code_hash").maybeSingle();
    if (!consumedCode) return oauthError("invalid_grant");

    try {
      const tokens = await issueToken(codeRow.user_id, clientId, codeRow.scope, codeRow.resource);
      return Response.json(tokens, { headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
    } catch {
      return oauthError("server_error", 500);
    }
  }

  if (grantType === "refresh_token") {
    const refreshToken = String(form.get("refresh_token") ?? "");
    if (!refreshToken || !clientId) return oauthError("invalid_request");
    const { data: refreshRow } = await admin.from("mcp_oauth_refresh_tokens").select("token_hash, user_id, client_id, scope, resource, expires_at, revoked_at")
      .eq("token_hash", hashToken(refreshToken)).maybeSingle();
    if (!refreshRow || refreshRow.revoked_at || new Date(refreshRow.expires_at).getTime() <= Date.now() || refreshRow.client_id !== clientId || refreshRow.resource !== resource) {
      return oauthError("invalid_grant");
    }
    const { data: revoked } = await admin.from("mcp_oauth_refresh_tokens").update({ revoked_at: new Date().toISOString() })
      .eq("token_hash", refreshRow.token_hash).is("revoked_at", null).select("token_hash").maybeSingle();
    if (!revoked) return oauthError("invalid_grant");
    try {
      const tokens = await issueToken(refreshRow.user_id, clientId, refreshRow.scope, refreshRow.resource);
      return Response.json(tokens, { headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
    } catch {
      return oauthError("server_error", 500);
    }
  }

  return oauthError("unsupported_grant_type");
}
