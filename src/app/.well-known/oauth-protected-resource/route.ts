import { getMcpIssuer, getMcpResource, MCP_SCOPES } from "@/lib/mcp/oauth";

export async function GET(request: Request) {
  const issuer = getMcpIssuer(request);
  return Response.json({
    resource: getMcpResource(request),
    authorization_servers: [issuer],
    bearer_methods_supported: ["header"],
    scopes_supported: [...MCP_SCOPES],
  }, { headers: { "Cache-Control": "public, max-age=300" } });
}
