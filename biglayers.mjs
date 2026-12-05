/** The same layer-tree measurements on a much bigger document (~2500 nodes). */
import pptr from "puppeteer-core";
import crypto from "node:crypto";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.argv[2] || "https://sdex-studio.vercel.app";
const prefix = process.argv[3] || "biglayers";
const FACTOR = Number(process.argv[4] || 4);
const out = { base: BASE };

const created = await fetch(`${BASE}/api/v1/projects`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Layer scale test" }) }).then((r) => r.json());
const pid = created.id, key = created.key;

const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 160)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, BASE))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);
await p.click('[data-testid="save-btn"]');
await sl(2500);
const session = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.endsWith(".session")).map((k) => localStorage.getItem(k)).find((v) => /^c_/.test(v || "")) || null);
out.session = session;
for (let i = 0; i < 10; i++) {
  const meta = await fetch(`${BASE}/api/v1/sync?session=${session}&meta=1`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (meta?.session) break;
  await sl(1000);
}
out.claim = await p.evaluate(async ({ s, pid, key }) => (await fetch("/api/v1/sync/claim", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ session: s, projectId: pid, key }) })).status, { s: session, pid, key });

const rec = await fetch(`${BASE}/api/v1/sync?project=${pid}`, { headers: { authorization: `Bearer ${key}` } }).then((r) => r.json());
const activeId = rec.session.ui?.activeProjectId ?? rec.session.projects[0].id;
const target = rec.session.projects.find((x) => x.id === activeId) ?? rec.session.projects[0];

let n = 0;
const newId = () => `n${(n++).toString(36)}${crypto.randomBytes(3).toString("hex")}`;
const clone = (node) => ({ ...node, id: newId(), children: (node.children ?? []).map(clone) });
const root = clone(target.ast);
root.children = [];
for (let i = 0; i < FACTOR; i++) for (const child of target.ast.children) root.children.push(clone(child));
const count = (node) => 1 + (node.children ?? []).reduce((s, c) => s + count(c), 0);
out.nodes = count(root);
out.bytes = JSON.stringify(root).length;

const wrote = await fetch(`${BASE}/api/mcp`, {
  method: "POST",
  headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "session_write", arguments: { projectId: pid, projectKey: key, sessionProjectId: target.id, ast: root, rev: rec.session.rev } } }),
}).then((r) => r.json());
out.write = String(wrote?.result?.content?.[0]?.text ?? "").slice(0, 100);
await sl(9000);
out.nodesInEditor = await p.evaluate(() => document.querySelectorAll("[data-forge-id]").length);

await p.evaluate(() => { const btn = [...document.querySelectorAll("button")].find((e) => /^layers$/i.test((e.innerText || "").trim())); if (btn) btn.click(); });
await sl(1500);
out.layerCount = await p.evaluate(() => {
  const el = [...document.querySelectorAll("div")].find((e) => /^Layers\s*\d+$/.test((e.innerText || "").replace(/\s+/g, " ").trim()));
  return el ? (el.innerText || "").replace(/\s+/g, " ").trim() : null;
});

await p.evaluate(() => {
  window.__lt = [];
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({ entryTypes: ["longtask"] }); } catch { /* */ }
  window.__frames = [];
  let last = performance.now();
  const tick = (t) => { window.__frames.push(Math.round(t - last)); last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  window.__reset = () => { window.__lt = []; window.__frames = []; };
  window.__stats = () => {
    const f = window.__frames.slice(1);
    const s = [...f].sort((a, b) => a - b);
    return { frames: f.length, p50: s[Math.floor(s.length * 0.5)] ?? null, p95: s[Math.floor(s.length * 0.95)] ?? null, worstFrame: s[s.length - 1] ?? null, longTaskCount: window.__lt.length, worstLongTask: window.__lt.length ? Math.max(...window.__lt) : 0 };
  };
});

const deep = await p.evaluate(() => {
  const rows = [...document.querySelectorAll("[data-layer-id]")];
  const target2 = rows[Math.min(rows.length - 1, Math.floor(rows.length * 0.6))];
  if (!target2) return null;
  const t = target2.querySelector('[aria-label="Collapse layer"], [aria-label="Expand layer"]') ?? target2;
  const r = t.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
});
if (deep) {
  await p.mouse.click(deep.x, deep.y); await sl(500);
  await p.evaluate(() => window.__reset());
  const t0 = Date.now();
  await p.mouse.click(deep.x, deep.y);
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  out.expand = { ms: Date.now() - t0, ...(await p.evaluate(() => window.__stats())) };
}

const box = await p.evaluate(() => {
  const row = document.querySelector("[data-layer-id]");
  const r = row?.getBoundingClientRect();
  return r ? { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 120) } : null;
});
if (box) {
  await p.mouse.move(box.x, box.y);
  await p.evaluate(() => window.__reset());
  for (let i = 0; i < 12; i++) { await p.mouse.wheel({ deltaY: 240 }); await sl(40); }
  out.scroll = await p.evaluate(() => window.__stats());
  await p.evaluate(() => window.__reset());
}

const field = await p.evaluate(() => {
  const el = document.querySelector('input[aria-label="Search pieces and layers"]');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
});
if (field) {
  await p.mouse.click(field.x, field.y);
  await p.evaluate(() => {
    window.__keys = [];
    const el = document.querySelector('input[aria-label="Search pieces and layers"]');
    el.addEventListener("keydown", () => { window.__k0 = performance.now(); }, true);
    const obs = () => { requestAnimationFrame(() => { if (window.__k0) { window.__keys.push(Math.round(performance.now() - window.__k0)); window.__k0 = null; } obs(); }); };
    obs();
  });
  await p.evaluate(() => window.__reset());
  for (const ch of "card") { await p.keyboard.type(ch); await sl(200); }
  out.typing = { ...(await p.evaluate(() => window.__stats())), keyToPaint: await p.evaluate(() => window.__keys.slice()) };
  out.searchRows = await p.evaluate(() => document.querySelectorAll("[data-layer-id]").length);
  for (let i = 0; i < 4; i++) await p.keyboard.press("Backspace");
  await sl(800);
  await p.evaluate(() => window.__reset());
}

const rows = await p.evaluate(() => [...document.querySelectorAll("[data-layer-id]")].slice(0, 20).map((e) => { const r = e.getBoundingClientRect(); return { x: r.left + Math.min(60, r.width / 2), y: r.top + r.height / 2 }; }));
if (rows.length) {
  await p.evaluate(() => window.__reset());
  const t0 = Date.now();
  await p.mouse.click(rows[0].x, rows[0].y);
  await p.keyboard.down("Shift");
  for (const r of rows.slice(1)) await p.mouse.click(r.x, r.y);
  await p.keyboard.up("Shift");
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  out.multiSelect = { rows: rows.length, ms: Date.now() - t0, ...(await p.evaluate(() => window.__stats())) };
}
await p.screenshot({ path: `/downloads/${prefix}-1-tree.png` });
console.log(JSON.stringify(out, null, 2));
await b.close();
