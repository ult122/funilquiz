import { getMcpIssuer, getMcpResource, MCP_SCOPES } from "@/lib/mcp/oauth";

export async function GET(request: Request, context: { params: Promise<{ quizId: string }> }) {
  const { quizId } = await context.params;
  const issuer = getMcpIssuer(request);
  return Response.json({
    resource: getMcpResource(request, quizId),
    authorization_servers: [issuer],
    bearer_methods_supported: ["header"],
    scopes_supported: [...MCP_SCOPES],
  }, { headers: { "Cache-Control": "public, max-age=300" } });
}
