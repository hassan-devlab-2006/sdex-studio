/** Is a shift-click expensive because of the tree, or because of the editor re-render behind it? */
import pptr from "puppeteer-core";
import crypto from "node:crypto";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.argv[2] || "https://sdex-studio.vercel.app";
const created = await fetch(`${BASE}/api/v1/projects`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Selcost" }) }).then((r) => r.json());
const pid = created.id, key = created.key;
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, BASE))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);
await p.click('[data-testid="save-btn"]');
await sl(2500);
const session = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.endsWith(".session")).map((k) => localStorage.getItem(k)).find((v) => /^c_/.test(v || "")) || null);
for (let i = 0; i < 10; i++) { const m = await fetch(`${BASE}/api/v1/sync?session=${session}&meta=1`).then((r) => (r.ok ? r.json() : null)).catch(() => null); if (m?.session) break; await sl(1000); }
for (let i = 0; i < 10; i++) { const m = await fetch(`${BASE}/api/v1/sync?session=${session}&meta=1`).then((r) => (r.ok ? r.json() : null)).catch(() => null); if (m?.session) break; await sl(1000); }
await p.evaluate(async ({ s, pid, key }) => fetch("/api/v1/sync/claim", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ session: s, projectId: pid, key }) }), { s: session, pid, key });
const rec = await fetch(`${BASE}/api/v1/sync?project=${pid}`, { headers: { authorization: `Bearer ${key}` } }).then((r) => r.json());
const activeId = rec.session.ui?.activeProjectId ?? rec.session.projects[0].id;
const target = rec.session.projects.find((x) => x.id === activeId) ?? rec.session.projects[0];
let n = 0;
const newId = () => `n${(n++).toString(36)}${crypto.randomBytes(3).toString("hex")}`;
const clone = (node) => ({ ...node, id: newId(), children: (node.children ?? []).map(clone) });
const root = clone(target.ast);
root.children = [];
for (let i = 0; i < 4; i++) for (const child of target.ast.children) root.children.push(clone(child));
await fetch(`${BASE}/api/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "session_write", arguments: { projectId: pid, projectKey: key, sessionProjectId: target.id, ast: root, rev: rec.session.rev } } }) });
await sl(9000);

const time = async (fn, count) => {
  const t0 = Date.now();
  await fn(count);
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  return Math.round((Date.now() - t0) / count);
};

// Canvas shift-clicks (no layer tree involved).
const canvasPoints = await p.evaluate(() => {
  const frame = document.querySelector("[data-preview-body]");
  const els = [...frame.querySelectorAll("[data-forge-id]")].slice(0, 12).map((e) => { const r = e.getBoundingClientRect(); return { x: r.left + Math.min(30, r.width / 2), y: r.top + 4 }; }).filter((q) => q.y > 60 && q.y < 1000);
  return els;
});
await p.mouse.click(canvasPoints[0].x, canvasPoints[0].y);
const canvasMs = await time(async (c) => { await p.keyboard.down("Shift"); for (const q of canvasPoints.slice(1, c + 1)) await p.mouse.click(q.x, q.y); await p.keyboard.up("Shift"); }, 6);

// Tree shift-clicks.
await p.evaluate(() => { const btn = [...document.querySelectorAll("button")].find((e) => /^layers$/i.test((e.innerText || "").trim())); if (btn) btn.click(); });
await sl(1200);
const rows = await p.evaluate(() => [...document.querySelectorAll("[data-layer-id]")].slice(0, 8).map((e) => { const r = e.getBoundingClientRect(); return { x: r.left + Math.min(60, r.width / 2), y: r.top + r.height / 2 }; }));
await p.mouse.click(rows[0].x, rows[0].y);
const treeMs = await time(async (c) => { await p.keyboard.down("Shift"); for (const q of rows.slice(1, c + 1)) await p.mouse.click(q.x, q.y); await p.keyboard.up("Shift"); }, 6);
console.log(JSON.stringify({ canvasClickMs: canvasMs, treeClickMs: treeMs }, null, 2));
await b.close();
