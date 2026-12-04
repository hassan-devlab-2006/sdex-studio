import crypto from "node:crypto";
import { CORS, verify, accessToken, refreshToken, consumeCodeOnce } from "@/lib/server/oauth";
import { limited } from "@/lib/server/guard";
import { readFormLimited, readJsonLimited } from "@/lib/server/body";
import { getProject } from "@/lib/server/store";
import { hydrate } from "@/lib/server/store";

const err = (error: string, status = 400) => Response.json({ error }, { status, headers: { ...CORS, "cache-control": "no-store" } });
export async function POST(req: Request) {
  if (limited("tok", req, 120, 3_600_000)) return err("slow_down", 429);
  // Bodies are read with a byte ceiling: the token endpoint is unauthenticated, so a huge
  // body must cost the function nothing. Anything that is neither JSON nor a form is refused.
  const ct = (req.headers.get("content-type") ?? "").toLowerCase();
  const raw = ct.includes("json") ? await readJsonLimited<Record<string, unknown>>(req) : ct.includes("form-urlencoded") ? await readFormLimited(req) : null;
  if (!raw) return err("invalid_request");
  const f: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) f[k] = typeof v === "string" ? v : String(v ?? "");
  let project = "";
  if (f.grant_type === "authorization_code") {
    const c = verify<{ p: string; cc: string; ru: string; cid: string }>(String(f.code ?? ""), "code");
    if (!c) return err("invalid_grant");
    if (c.ru !== f.redirect_uri || (f.client_id && c.cid !== f.client_id)) return err("invalid_grant");
    const want = crypto.createHash("sha256").update(String(f.code_verifier ?? "")).digest("base64url");
    if (!f.code_verifier || want !== c.cc) return err("invalid_grant");
    // Single use: a code redeemed once is spent, however many times it is presented.
    if (!(await consumeCodeOnce(String(f.code ?? "")))) return err("invalid_grant");
    project = c.p;
  } else if (f.grant_type === "refresh_token") {
    const r = String(f.refresh_token ?? "");
    const v = r.startsWith("sdxrt_") ? verify<{ p: string }>(r.slice(6), "rt") : null;
    if (!v) return err("invalid_grant");
    project = v.p;
  } else return err("unsupported_grant_type");
  await hydrate(project);
  if (!getProject(project)) return err("invalid_grant");
  return Response.json({ access_token: accessToken(project), token_type: "Bearer", expires_in: 3600, refresh_token: refreshToken(project), scope: "project" }, { headers: { ...CORS, "cache-control": "no-store" } });
}
export async function OPTIONS() { return new Response(null, { status: 204, headers: CORS }); }
