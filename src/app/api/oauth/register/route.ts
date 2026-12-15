import { randomUUID } from "node:crypto";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";

const registrationSchema = z.object({
  client_name: z.string().trim().min(1).max(120).optional(),
  redirect_uris: z.array(z.string().url()).min(1).max(10),
  grant_types: z.array(z.string()).optional(),
  response_types: z.array(z.string()).optional(),
  token_endpoint_auth_method: z.literal("none").optional(),
});

function safeRedirectUri(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || (url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname));
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const input = await request.json().catch(() => null);
  const parsed = registrationSchema.safeParse(input);
  if (!parsed.success || parsed.data.redirect_uris.some((uri) => !safeRedirectUri(uri))) {
    return Response.json({ error: "invalid_client_metadata" }, { status: 400 });
  }

  const grantTypes = parsed.data.grant_types ?? ["authorization_code", "refresh_token"];
  const responseTypes = parsed.data.response_types ?? ["code"];
  if (grantTypes.some((grant) => !["authorization_code", "refresh_token"].includes(grant)) || responseTypes.some((type) => type !== "code")) {
    return Response.json({ error: "invalid_client_metadata" }, { status: 400 });
  }

  const clientId = randomUUID();
  const supabase = createAdminClient();
  const { error } = await supabase.from("mcp_oauth_clients").insert({
    client_id: clientId,
    client_name: parsed.data.client_name ?? "MCP client",
    redirect_uris: parsed.data.redirect_uris,
    grant_types: grantTypes,
    response_types: responseTypes,
    token_endpoint_auth_method: "none",
  });
  if (error) return Response.json({ error: "server_error" }, { status: 500 });

  return Response.json({
    client_id: clientId,
    client_name: parsed.data.client_name ?? "MCP client",
    redirect_uris: parsed.data.redirect_uris,
    grant_types: grantTypes,
    response_types: responseTypes,
    token_endpoint_auth_method: "none",
  }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
