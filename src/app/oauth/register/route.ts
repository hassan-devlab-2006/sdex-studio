import { CORS, okRedirect, sign } from "@/lib/server/oauth";
import { limited } from "@/lib/server/guard";
export async function POST(req: Request) {
  if (limited("reg", req, 60, 3_600_000)) return Response.json({ error: "slow_down" }, { status: 429, headers: CORS });
  let b: { redirect_uris?: unknown; client_name?: unknown } = {};
  try { b = await req.json(); } catch { /* empty */ }
  const uris = Array.isArray(b.redirect_uris) ? b.redirect_uris.map(String).filter(okRedirect).slice(0, 8) : [];
  if (!uris.length) return Response.json({ error: "invalid_redirect_uri" }, { status: 400, headers: CORS });
  const client_id = "c_" + sign({ t: "cid", r: uris }, 365 * 86400);
  return Response.json({ client_id, client_name: String(b.client_name ?? "MCP client").slice(0, 80), redirect_uris: uris, grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none" }, { status: 201, headers: CORS });
}
export async function OPTIONS() { return new Response(null, { status: 204, headers: CORS }); }
