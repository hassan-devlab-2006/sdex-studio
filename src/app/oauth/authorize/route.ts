import { authReq } from "@/lib/server/guard";
import { verify, sign, okRedirect } from "@/lib/server/oauth";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const HEAD = { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "content-security-policy": "frame-ancestors 'none'; base-uri 'none'; form-action 'self' https: http://localhost:* http://127.0.0.1:*" };
type Q = { client_id: string; redirect_uri: string; state: string; code_challenge: string; code_challenge_method: string; response_type: string; resource: string };
const KEYS: (keyof Q)[] = ["client_id", "redirect_uri", "state", "code_challenge", "code_challenge_method", "response_type", "resource"];

/** Where the access code will be delivered, so the person can see who is asking before pasting a code. */
function targetHost(uri: string): string {
  try { return new URL(uri).host; } catch { return ""; }
}
function page(q: Q, error = "") {
  const hidden = KEYS.map((k) => `<input type="hidden" name="${k}" value="${esc(q[k] ?? "")}">`).join("");
  const host = targetHost(q.redirect_uri);
  const who = host ? `<p>After you allow it, the access code goes to <b>${esc(host)}</b>. If you did not start this from ${esc(host)}, close this page.</p>` : "";
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Connect to SDEX Studio</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:var(--bg-canvas);color:var(--text-primary);font:15px/1.5 system-ui,sans-serif;padding:20px}
.c{width:100%;max-width:420px;background:var(--bg-canvas);border:1px solid var(--border);border-radius:14px;padding:24px}h1{font-size:19px;margin:0 0 6px}p{color:var(--text-secondary);font-size:13px;margin:0 0 14px}
input[type=text]{width:100%;height:44px;border-radius:8px;border:1px solid var(--bg-hover);background:var(--bg-canvas);color:var(--text-primary);padding:0 12px;font:13px ui-monospace,monospace}
button{margin-top:12px;width:100%;height:44px;border:0;border-radius:8px;background:var(--text-primary);color:var(--bg-canvas);font-weight:600;font-size:14px}.e{color:var(--danger);font-size:12px;margin-top:8px}.h{font-size:12px;color:var(--text-secondary);margin-top:14px}</style></head><body><form class="c" method="post">
<h1>Connect to SDEX Studio</h1><p>Paste the <b>connection code</b> from the Agents screen in SDEX Studio (Copy next to "Connection code"). It lets this assistant read and edit that one project.</p>${who}
${hidden}<input type="text" name="code" placeholder="p_xxxx.sdex_sk_xxxx" autocomplete="off" autocapitalize="off" spellcheck="false" required>${error ? `<div class="e">${esc(error)}</div>` : ""}<button type="submit">Allow access</button>
<div class="h">Only the project in that code is shared. Revoke the key in SDEX Studio to cut access at any time.</div></form></body></html>`, { headers: HEAD });
}
function parse(src: URLSearchParams | FormData): Q { const q = {} as Q; for (const k of KEYS) q[k] = String(src.get(k) ?? ""); return q; }
function check(q: Q): string {
  if (q.response_type !== "code") return "Unsupported response type.";
  if (q.code_challenge_method !== "S256" || !q.code_challenge) return "PKCE (S256) is required.";
  if (!okRedirect(q.redirect_uri)) return "Bad redirect address.";
  const cid = q.client_id.startsWith("c_") ? verify<{ r: string[] }>(q.client_id.slice(2), "cid") : null;
  if (!cid || !cid.r.includes(q.redirect_uri)) return "This connection was not registered here. In the connector settings choose \"Automatic registration (DCR)\" as the way the client identifies itself, then connect again.";
  return "";
}
export async function GET(req: Request) {
  const q = parse(new URL(req.url).searchParams);
  const bad = check(q);
  return bad ? new Response(esc(bad), { status: 400, headers: HEAD }) : page(q);
}
export async function POST(req: Request) {
  const fd = await req.formData();
  const q = parse(fd);
  const bad = check(q);
  if (bad) return new Response(esc(bad), { status: 400, headers: HEAD });
  const raw = String(fd.get("code") ?? "").trim();
  const dot = raw.indexOf(".");
  const pid = dot > 0 ? raw.slice(0, dot) : "";
  const key = dot > 0 ? raw.slice(dot + 1) : "";
  const headers = new Headers({ authorization: `Bearer ${key}` });
  const xf = req.headers.get("x-forwarded-for"); if (xf) headers.set("x-forwarded-for", xf);
  const { project, blocked } = await authReq(pid, new Request(req.url, { headers }));
  if (blocked) return page(q, "Too many tries. Wait a minute.");
  if (!project) return page(q, "That code did not work. Copy it again from the Agents screen.");
  // 120s is plenty for the client to redeem it, and it shortens the window a leaked code lives in.
  const code = sign({ t: "code", p: project.id, cc: q.code_challenge, ru: q.redirect_uri, cid: q.client_id }, 120);
  const u = new URL(q.redirect_uri);
  u.searchParams.set("code", code);
  if (q.state) u.searchParams.set("state", q.state);
  return new Response(null, { status: 303, headers: { location: u.toString(), "cache-control": "no-store" } });
}
