import { NextResponse } from "next/server";
import { randomOpaqueToken, hashToken, getMcpIssuer, isValidMcpResource } from "@/lib/mcp/oauth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

function redirectWithError(redirectUri: string, state: string, error: string, issuer: string) {
  const target = new URL(redirectUri);
  target.searchParams.set("error", error);
  if (state) target.searchParams.set("state", state);
  target.searchParams.set("iss", issuer);
  return NextResponse.redirect(target, 302);
}

export async function POST(request: Request) {
  const form = await request.formData();
  const clientId = String(form.get("client_id") ?? "");
  const redirectUri = String(form.get("redirect_uri") ?? "");
  const state = String(form.get("state") ?? "");
  const challenge = String(form.get("code_challenge") ?? "");
  const challengeMethod = String(form.get("code_challenge_method") ?? "");
  const resource = String(form.get("resource") ?? "");
  const scope = String(form.get("scope") ?? "quiz:read quiz:write");
  const issuer = getMcpIssuer(request);
  const admin = createAdminClient();
  const { data: client } = await admin.from("mcp_oauth_clients").select("redirect_uris").eq("client_id", clientId).maybeSingle();

  if (!client || !client.redirect_uris.includes(redirectUri)) {
    return NextResponse.json({ error: "Invalid OAuth client or redirect URI." }, { status: 400 });
  }
  if (!isValidMcpResource(resource, request) || !/^[A-Za-z0-9_-]{43,128}$/.test(challenge) || challengeMethod !== "S256" || !state) {
    return redirectWithError(redirectUri, state, "invalid_request", issuer);
  }

  if (form.get("decision") !== "allow") {
    return redirectWithError(redirectUri, state, "access_denied", issuer);
  }

  const requestedScopes = [...new Set(scope.split(/\s+/).filter(Boolean))];
  if (!requestedScopes.length || requestedScopes.some((item) => !["quiz:read", "quiz:write"].includes(item))) {
    return redirectWithError(redirectUri, state, "invalid_scope", issuer);
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const quizId = new URL(resource).pathname.split("/").at(-1)!;
  const { data: quiz } = await admin.from("quizzes").select("id").eq("id", quizId).eq("user_id", user.id).eq("status", "draft").maybeSingle();
  if (!quiz) return redirectWithError(redirectUri, state, "access_denied", issuer);

  const code = randomOpaqueToken();
  const { error } = await admin.from("mcp_oauth_codes").insert({
    code_hash: hashToken(code),
    user_id: user.id,
    client_id: clientId,
    redirect_uri: redirectUri,
    code_challenge: challenge,
    code_challenge_method: challengeMethod,
    scope: requestedScopes.join(" "),
    resource,
    expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
  });
  if (error) return NextResponse.json({ error: "Could not issue authorization code." }, { status: 500 });

  const target = new URL(redirectUri);
  target.searchParams.set("code", code);
  target.searchParams.set("state", state);
  target.searchParams.set("iss", issuer);
  return NextResponse.redirect(target, 302);
}
