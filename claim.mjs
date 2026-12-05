/** A project key adopts the editor's session: an outside agent reads and writes the person's work. */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const prefix = process.argv[3] || "claim";
const out = { base };

const mcp = async (name, args) => {
  const r = await fetch(`${base}/api/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
  });
  const j = await r.json();
  const t = j?.result?.content?.[0]?.text;
  let body = t;
  try { body = t ? JSON.parse(t) : j; } catch { body = t; }
  return { isError: Boolean(j?.result?.isError), body };
};

// A project with a key, the same thing the editor's "Create API key" makes.
const blank = { id: "root", type: "Page", name: "Claim test", props: {}, style: { width: "100%", minHeight: "100%" }, children: [] };
const created = await fetch(`${base}/api/v1/projects`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Claim test", ast: blank }) }).then((r) => r.json());
out.project = { id: created.id, key: created.key ? `${created.key.slice(0, 8)}…` : null };
out.beforeClaim = await fetch(`${base}/api/v1/sync?project=${created.id}`, { headers: { authorization: `Bearer ${created.key}` } }).then(async (r) => ({ status: r.status, body: await r.json() }));

const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 200)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);

// The editor saves once, so the record exists.
await p.click('[data-testid="save-btn"]');
await sl(2500);
const session = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.endsWith(".session")).map((k) => localStorage.getItem(k)).find((v) => /^c_/.test(v || "")) || null);
out.session = session;
// Wait for the record to be readable before claiming it (a slow first write on the deployed build).
for (let i = 0; i < 10; i++) {
  const meta = await fetch(`${base}/api/v1/sync?session=${session}&meta=1`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (meta?.session) { out.recordBeforeClaim = { rev: meta.session.rev }; break; }
  await sl(1000);
}

// The claim: the key adopts the record.
out.claim = await p.evaluate(async ({ session, projectId, key }) => {
  const r = await fetch("/api/v1/sync/claim", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ session, projectId, key }) });
  return { status: r.status, body: await r.json() };
}, { session, projectId: created.id, key: created.key });

out.afterClaim = await fetch(`${base}/api/v1/sync?project=${created.id}`, { headers: { authorization: `Bearer ${created.key}` } }).then(async (r) => {
  const j = await r.json();
  return { status: r.status, rev: j.session?.rev, claimedBy: j.session?.claimedBy, projects: (j.session?.projects ?? []).map((x) => x.name) };
});

// An outside agent reads the person's editor.
out.mcpSessionRead = await mcp("session_read", { projectId: created.id, projectKey: created.key });

// The agent writes a change into the project that is open in the editor.
const full = await fetch(`${base}/api/v1/sync?project=${created.id}`, { headers: { authorization: `Bearer ${created.key}` } }).then((r) => r.json());
if (!full.session) { out.fullReadFailed = full; console.log(JSON.stringify(out, null, 2)); await b.close(); process.exit(1); }
const activeId = full.session.ui?.activeProjectId ?? full.session.projects[0].id;
const target = full.session.projects.find((x) => x.id === activeId) ?? full.session.projects[0];
const marker = "Agent wrote this line";
const clone = JSON.parse(JSON.stringify(target.ast));
const walk = (n) => {
  if (n.type === "Text" && (n.props?.text ?? "").trim().length > 2) { n.props.text = marker; return true; }
  for (const c of n.children ?? []) if (walk(c)) return true;
  return false;
};
walk(clone);
out.wroteText = clone !== target.ast;
out.mcpSessionWrite = await mcp("session_write", { projectId: created.id, projectKey: created.key, sessionProjectId: target.id, ast: clone, rev: full.session.rev });
await sl(9000);

out.editorShowsAgentText = await p.evaluate((m) => (document.body.innerText || "").includes(m), marker);
out.statusAfterAgentWrite = await p.evaluate(() => {
  const el = document.querySelector('[data-testid="save-state"]');
  return { text: (el?.innerText || "").trim(), state: el?.getAttribute("data-state"), where: el?.getAttribute("data-where") };
});
const recordNow = await fetch(`${base}/api/v1/sync?project=${created.id}`, { headers: { authorization: `Bearer ${created.key}` } }).then((r) => r.json());
out.revAfterAgentWrite = recordNow.session?.rev;
out.agentTextInRecord = JSON.stringify(recordNow.session?.projects ?? []).includes(marker);
await p.screenshot({ path: `/downloads/${prefix}-1-agent-wrote.png` });

// A stale write is refused: the agent's own revision guard.
out.staleWrite = await mcp("session_write", { projectId: created.id, projectKey: created.key, sessionProjectId: target.id, ast: clone, rev: full.session.rev });

console.log(JSON.stringify(out, null, 2));
await b.close();
