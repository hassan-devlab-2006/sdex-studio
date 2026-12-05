import { origin, CORS } from "@/lib/server/oauth";
export async function GET(req: Request) {
  const o = origin(req);
  return Response.json({
    issuer: o, authorization_endpoint: `${o}/oauth/authorize`, token_endpoint: `${o}/oauth/token`, registration_endpoint: `${o}/oauth/register`,
    response_types_supported: ["code"], grant_types_supported: ["authorization_code", "refresh_token"], code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"], scopes_supported: ["project"],
  }, { headers: CORS });
}
export async function OPTIONS() { return new Response(null, { status: 204, headers: CORS }); }
