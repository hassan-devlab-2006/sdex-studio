/** Follow the How to connect card as a stranger would, in a real browser, and record where it breaks. */
import pptr from "puppeteer-core";
import crypto from "node:crypto";
const BASE = process.argv[2] || "https://sdex-studio.vercel.app";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { base: BASE };

const j = async (method, path, body, headers) => {
  const r = await fetch(BASE + path, { method, headers: { "content-type": "application/json", ...(headers || {}) }, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let parsed; try { parsed = JSON.parse(text); } catch { parsed = text; }
  return { status: r.status, headers: Object.fromEntries(r.headers), body: parsed };
};

// A person presses "Create API key".
const created = await j("POST", "/api/v1/projects", { name: "Stranger walk" });
const pid = created.body.id, key = created.body.key;
out.project = { id: pid, keyShown: key?.slice(0, 9) };

// A client registers (what Claude/ChatGPT do behind the "Add custom connector" screen).
const redirect = "https://claude.ai/api/mcp/auth_callback";
const reg = await j("POST", "/oauth/register", { client_name: "Stranger walk", redirect_uris: [redirect], grant_types: ["authorization_code"], response_types: ["code"], token_endpoint_auth_method: "none" });
out.register = { status: reg.status, client: String(reg.body.client_id || "").slice(0, 12) };

const verifier = crypto.randomBytes(32).toString("base64url");
const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
const q = new URLSearchParams({ response_type: "code", client_id: reg.body.client_id, redirect_uri: redirect, state: "s1", code_challenge: challenge, code_challenge_method: "S256", resource: BASE + "/api/mcp" });

// The sign-in page opens in the person's browser.
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900 });
let landed = "";
p.on("request", (r) => { if (r.url().startsWith(redirect)) landed = r.url(); });
await p.goto(`${BASE}/oauth/authorize?${q.toString()}`, { waitUntil: "networkidle2" });
out.signInPage = { title: await p.title(), hasField: await p.evaluate(() => Boolean(document.querySelector('input[name="code"]'))) };
await p.screenshot({ path: "/downloads/stranger-1-signin.png" });

// Paste the connection code and allow.
await p.type('input[name="code"]', `${pid}.${key}`, { delay: 5 });
await Promise.all([
  p.click('button[type="submit"]').catch(() => {}),
  sl(6000),
]);
out.afterSubmit = { url: p.url().slice(0, 80), landedAtCallback: landed.slice(0, 120) };
const code = new URL(landed || "https://x/?code=").searchParams.get("code") || "";
out.codeIssued = Boolean(code);
await p.screenshot({ path: "/downloads/stranger-2-after-allow.png" });

// The client redeems it.
const form = new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirect, client_id: reg.body.client_id, code_verifier: verifier });
const tok = await fetch(`${BASE}/oauth/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: form.toString() }).then(async (r) => ({ status: r.status, body: await r.json().catch(() => ({})) }));
out.token = { status: tok.status, hasAccess: Boolean(tok.body.access_token) };
const at = tok.body.access_token || "";

// The client then calls the server with that token.
const call = async (name, args, auth) => {
  const r = await fetch(`${BASE}/api/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", ...(auth ? { authorization: auth } : {}) }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) });
  const jj = await r.json().catch(() => ({}));
  return { status: r.status, text: String(jj?.result?.content?.[0]?.text ?? "").slice(0, 70), error: jj?.error?.message };
};
out.getProjectViaOauth = await call("get_project", {}, `Bearer ${at}`);
out.buildViaOauth = await call("build_platform", { name: "Stranger Test", industry: "saas" }, `Bearer ${at}`);

// The other route the card offers: a key in a header (Claude Code, Cursor).
out.getProjectViaHeaderKey = await call("get_project", {}, `Bearer ${key}`);
out.getProjectViaQueryKey = await call("get_project", {}, null);

// Resource metadata the 401 points at.
const rm = await fetch(`${BASE}/.well-known/oauth-protected-resource/api/mcp`);
out.resourceMetadata = { status: rm.status, body: (await rm.text()).slice(0, 120) };

console.log(JSON.stringify(out, null, 2));
await b.close();
