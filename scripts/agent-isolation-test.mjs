// Agent isolation proof: an external agent (MCP/API token) must control ONLY its own
// account's projects - never platform files, shared templates, or another account.
// Usage: node scripts/agent-isolation-test.mjs <port>
// Run the platform with AGENT_RATE_PER_MIN / AGENT_DAILY_LIMIT set small to prove both caps.
const port = process.argv[2] || "3500";
const B = `http://localhost:${port}`;
const res = [];
const ok = (name, v, extra = "") => { res.push([name, !!v]); console.log(v ? "PASS" : "FAIL", name, extra); };
const j = (r) => r.json().catch(() => ({}));
const mcp = async (key, tool, args = {}, id = 1, proj = "x") => {
  const r = await fetch(`${B}/api/mcp?project=${encodeURIComponent(proj)}`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${key}` }, body: JSON.stringify({ jsonrpc: "2.0", id, method: "tools/call", params: { name: tool, arguments: args } }) });
  return { status: r.status, body: await j(r) };
};
const refused = (r) => r.status >= 400 || r.body?.result?.isError === true || !!r.body?.error;
const ast = { id: "root", type: "Page", name: "P", props: {}, style: {}, children: [{ id: "t", type: "Text", name: "t", props: { text: "hello" }, style: {}, children: [] }] };

// ---- setup: account A (workspace Ws + member project Pa), account B (standalone Pb), token C (Pc for rate tests)
const ws = await j(await fetch(`${B}/api/v1/workspaces`, { method: "POST" }));
const pa = await j(await fetch(`${B}/api/v1/workspaces/${ws.id}/projects`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${ws.key}` }, body: JSON.stringify({ name: "AccountA project", ast }) }));
const pb = await j(await fetch(`${B}/api/v1/projects`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "AccountB project", ast }) }));
const pc = await j(await fetch(`${B}/api/v1/projects`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "AccountC project", ast }) }));
ok("setup: two accounts + rate-test token created", ws.key && pa.id && pb.key && pc.key, `ws=${ws.id} pa=${pa.id} pb=${pb.id} pc=${pc.id}`);

// ---- 1. unauthenticated is refused
const noauth = await mcp("sdex_sk_wrong", "get_project");
ok("bad key is refused (401)", noauth.status === 401);

// ---- 2. cross-account control is refused, own account works
const x1 = await mcp(ws.key, "replace_project", { projectId: pb.id, ast }, 1, ws.id);
ok("account A token cannot rewrite account B project (MCP)", refused(x1), JSON.stringify(x1.body?.result?.content?.[0]?.text ?? x1.body?.error ?? "").slice(0, 90));
const x2 = await fetch(`${B}/api/v1/projects/${pb.id}`, { headers: { authorization: `Bearer ${ws.key}` } });
ok("account A token cannot read account B project (REST)", x2.status === 401);
const own = await mcp(pb.key, "get_project", {}, 1, pb.id);
ok("account B token still controls its own project", own.body?.result?.isError !== true && JSON.stringify(own.body?.result ?? "").includes("AccountB project"));
const after = await j(await fetch(`${B}/api/v1/projects/${pb.id}`, { headers: { authorization: `Bearer ${pb.key}` } }));
ok("account B project untouched after attack (rev 1, original name)", after.rev === 1 && after.name === "AccountB project", `rev=${after.rev} name=${after.name}`);

// ---- 3. no path from agent input to platform files
const t1 = await mcp(pb.key, "edit_template", { name: "navbar" }, 1, pb.id);
ok("tool allowlist: edit_template does not exist", refused(t1) && t1.body?.result?.isError !== false, JSON.stringify(t1.body?.error ?? "").slice(0, 60));
const t2 = await mcp(pb.key, "get_project", { projectId: "../../package.json", projectKey: pb.key }, 1, pb.id);
ok("path traversal as project id is refused", refused(t2));
const t3 = await fetch(`${B}/api/v1/projects/..%2F..%2Fpackage.json`, { headers: { authorization: `Bearer ${pb.key}` } });
ok("path traversal over REST is refused", [400, 401, 404].includes(t3.status), `status=${t3.status}`);
const t4 = await fetch(`${B}/api/v1/templates`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${pb.key}` }, body: "{}" });
ok("no endpoint writes shared templates", [404, 405].includes(t4.status), `status=${t4.status}`);
const t5 = await mcp(pb.key, "get_project", { projectId: "sdex-shared-library", projectKey: pb.key }, 1, pb.id);
ok("shared library id not reachable with a project key", refused(t5));

// ---- 4. per-token rate limit and daily cap (env set small for this proof)
const perMin = Number(process.env.AGENT_RATE_PER_MIN ?? 300), perDay = Number(process.env.AGENT_DAILY_LIMIT ?? 10000);
const mode = process.env.AGENT_TEST_MODE ?? "all";
if (mode === "all" || mode === "minute") {
  let first429min = 0; for (let i = 1; i <= perMin + 4; i++) { const r = await mcp(pb.key, "get_project", {}, i, pb.id); if (r.status === 429) { first429min = i; break; } }
  ok(`per-minute rate cap trips (limit ${perMin})`, first429min > 0 && first429min <= perMin + 1, `first 429 on call #${first429min}`);
}
if (mode === "all" || mode === "day") {
  let first429day = 0; for (let i = 1; i <= perDay + 4; i++) { const r = await mcp(pc.key, "get_project", {}, i, pc.id); if (r.status === 429) { first429day = i; break; } }
  ok(`daily cap trips (limit ${perDay})`, first429day > 0 && first429day <= perDay + 1, `first 429 on call #${first429day}`);
}

const bad = res.filter((r) => !r[1]);
console.log(`\n${res.length - bad.length}/${res.length} passed`);
process.exit(bad.length ? 1 : 0);
