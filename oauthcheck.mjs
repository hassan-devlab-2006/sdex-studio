import crypto from "node:crypto";
const B = "https://sdex-studio.vercel.app";
const form = (o) => new URLSearchParams(o).toString();
const reg = await fetch(`${B}/oauth/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: "verify", redirect_uris: ["https://example.com/cb"] }) });
const client = await reg.json();
console.log("register:", reg.status, client.client_id ? "client ok" : JSON.stringify(client).slice(0, 120));
const pj = await (await fetch(`${B}/api/v1/projects`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "zz-oauth-verify" }) })).json();
console.log("project:", pj.id ? "created" : JSON.stringify(pj).slice(0, 120));
const verifier = crypto.randomBytes(32).toString("base64url");
const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
const redirect = "https://example.com/cb";
const authRes = await fetch(`${B}/oauth/authorize`, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: form({ client_id: client.client_id, redirect_uri: redirect, state: "s1", code_challenge: challenge, code_challenge_method: "S256", response_type: "code", resource: B, code: `${pj.id}.${pj.key}` }) });
const loc = authRes.headers.get("location") || "";
const code = loc.includes("code=") ? new URL(loc).searchParams.get("code") : "";
console.log("authorize:", authRes.status, code ? "code issued" : loc.slice(0, 120));
const tokBody = form({ grant_type: "authorization_code", code, code_verifier: verifier, redirect_uri: redirect, client_id: client.client_id });
const t1 = await fetch(`${B}/oauth/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: tokBody });
const j1 = await t1.json().catch(() => ({}));
console.log("token #1:", t1.status, j1.access_token ? "access token ok" : JSON.stringify(j1).slice(0, 80));
await new Promise(r => setTimeout(r, 9000));
const t2 = await fetch(`${B}/oauth/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: tokBody });
const j2 = await t2.json().catch(() => ({}));
console.log("token #2 (9s later):", t2.status, JSON.stringify(j2).slice(0, 80));
if (j1.access_token) {
  const use = await fetch(`${B}/api/v1/projects/${pj.id}`, { headers: { authorization: `Bearer ${j1.access_token}` } });
  console.log("access token use:", use.status);
}
