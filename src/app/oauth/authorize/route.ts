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
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0c0f14;color:#e8ebf1;font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;padding:20px}
.c{width:100%;max-width:440px;background:#14181f;border:1px solid #2a303a;border-radius:16px;padding:26px;box-shadow:0 20px 60px rgba(0,0,0,.45)}
.brand{display:flex;align-items:center;gap:8px;margin:0 0 18px}.brand span{font-size:13px;font-weight:700;letter-spacing:.14em;color:#a0a8b5}
h1{font-size:20px;margin:0 0 8px;letter-spacing:-.01em}p{color:#a0a8b5;font-size:13px;margin:0 0 14px;line-height:1.55}
b{color:#e8ebf1;font-weight:600}
input[type=text]{width:100%;height:44px;border-radius:10px;border:1px solid #272e39;background:#0c0f14;color:#e8ebf1;padding:0 12px;font:13px ui-monospace,SFMono-Regular,Menlo,monospace;outline:none}
input[type=text]:focus{border-color:#7189f5;box-shadow:0 0 0 3px rgba(113,137,245,.18)}
button{margin-top:14px;width:100%;height:44px;border:0;border-radius:10px;background:#7189f5;color:#0c0f14;font-weight:700;font-size:14px;cursor:pointer}
button:hover{background:#8497f7}.e{color:#e16e72;font-size:12px;margin-top:10px}.h{font-size:12px;color:#7d8592;margin-top:16px;line-height:1.5}</style></head><body><form class="c" method="post">
<div class="brand"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l9 5v10l-9 5-9-5V7l9-5z" fill="none" stroke="#7189f5" stroke-width="1.6"/><path d="M12 8l4.5 2.5v5L12 18l-4.5-2.5v-5L12 8z" fill="#7189f5"/></svg><span>SDEX STUDIO</span></div>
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
