/** Revoking the key must cut an already-issued OAuth token too. */
import pptr from "puppeteer-core";
import crypto from "node:crypto";
const BASE = "https://sdex-studio.vercel.app";
const j = async (method, path, body, headers) => {
  const r = await fetch(BASE + path, { method, headers: { "content-type": "application/json", ...(headers || {}) }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let b; try { b = JSON.parse(t); } catch { b = t; }
  return { status: r.status, body: b };
};
const created = await j("POST", "/api/v1/projects", { name: "Revoke test" });
const pid = created.body.id, key = created.body.key;
const redirect = "https://claude.ai/api/mcp/auth_callback";
const reg = await j("POST", "/oauth/register", { client_name: "revoke", redirect_uris: [redirect], grant_types: ["authorization_code"], response_types: ["code"], token_endpoint_auth_method: "none" });
const verifier = crypto.randomBytes(32).toString("base64url");
const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
const q = new URLSearchParams({ response_type: "code", client_id: reg.body.client_id, redirect_uri: redirect, state: "s", code_challenge: challenge, code_challenge_method: "S256" });
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
let landed = "";
p.on("request", (r) => { if (r.url().startsWith(redirect)) landed = r.url(); });
await p.goto(`${BASE}/oauth/authorize?${q}`, { waitUntil: "networkidle2" });
await p.type('input[name="code"]', `${pid}.${key}`);
await Promise.all([p.click('button[type="submit"]').catch(() => {}), new Promise((r) => setTimeout(r, 5000))]);
const code = new URL(landed || "https://x/?code=").searchParams.get("code") || "";
const form = new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirect, client_id: reg.body.client_id, code_verifier: verifier });
const tok = await fetch(`${BASE}/oauth/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: form.toString() }).then((r) => r.json());
const at = tok.access_token;
const call = async () => {
  const r = await fetch(`${BASE}/api/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${at}` }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "get_project", arguments: {} } }) });
  return r.status;
};
const before = await call();
const revoked = await fetch(`${BASE}/api/v1/projects/${pid}`, { method: "DELETE", headers: { authorization: `Bearer ${key}` } });
const after = await call();
console.log(JSON.stringify({ tokenMinted: Boolean(at), beforeRevoke: before, revokeStatus: revoked.status, afterRevoke: after }, null, 2));
await b.close();
