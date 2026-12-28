/** Layer tree on a 626-node project: expand, scroll, search, multi-select, measured. */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "https://sdex-studio.vercel.app";
const prefix = process.argv[3] || "layers";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 160)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);

const out = { base };
out.project = await p.evaluate(() => (document.querySelector('[data-testid="title-project"]')?.innerText || "").trim());

// Open the Layers tab in the BUILD panel.
out.openedLayers = await p.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find((e) => /^layers$/i.test((e.innerText || "").trim()));
  if (btn) { btn.click(); return true; }
  return false;
});
await sl(1200);
out.rows = await p.evaluate(() => document.querySelectorAll("[data-layer-id]").length);
out.layerCount = await p.evaluate(() => {
  const el = [...document.querySelectorAll("div")].find((e) => /^Layers\s*\d+$/.test((e.innerText || "").replace(/\s+/g, " ").trim()));
  return el ? (el.innerText || "").replace(/\s+/g, " ").trim() : null;
});

// Instrument: long tasks and frame gaps.
await p.evaluate(() => {
  window.__lt = [];
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({ entryTypes: ["longtask"] }); } catch { /* not supported */ }
  window.__frames = [];
  let last = performance.now();
  const tick = (t) => { window.__frames.push(Math.round(t - last)); last = t; if (window.__frames.length < 100000) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  window.__reset = () => { window.__lt = []; window.__frames = []; };
  window.__stats = () => {
    const f = window.__frames.slice(1);
    const sorted = [...f].sort((a, b) => a - b);
    return { frames: f.length, p50: sorted[Math.floor(sorted.length * 0.5)] ?? null, p95: sorted[Math.floor(sorted.length * 0.95)] ?? null, worstFrame: sorted[sorted.length - 1] ?? null, longTasks: window.__lt.slice(0, 20), longTaskCount: window.__lt.length };
  };
});

// 1. Expand a deep branch: collapse a row, then expand it, timing the row count change.
const deep = await p.evaluate(() => {
  const rows = [...document.querySelectorAll("[data-layer-id]")];
  const target = rows[Math.min(rows.length - 1, Math.floor(rows.length * 0.6))];
  if (!target) return null;
  target.scrollIntoView({ block: "center" });
  const r = target.getBoundingClientRect();
  const toggle = target.querySelector('[aria-label="Collapse layer"], [aria-label="Expand layer"]');
  const t = toggle ? toggle.getBoundingClientRect() : r;
  return { id: target.getAttribute("data-layer-id"), x: t.left + t.width / 2, y: t.top + t.height / 2 };
});
if (deep) {
  await p.mouse.click(deep.x, deep.y); // collapse
  await sl(400);
  await p.evaluate(() => window.__reset());
  const t0 = Date.now();
  await p.mouse.click(deep.x, deep.y); // expand
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  out.expand = { ms: Date.now() - t0, ...(await p.evaluate(() => window.__stats())) };
  await sl(300);
}

// 2. Scroll the tree.
const box = await p.evaluate(() => {
  const row = document.querySelector("[data-layer-id]");
  const scroller = row?.closest("div[style*='overflow']") ?? row?.parentElement?.parentElement;
  const r = (scroller ?? row)?.getBoundingClientRect();
  return r ? { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 120) } : null;
});
if (box) {
  await p.mouse.move(box.x, box.y);
  await p.evaluate(() => window.__reset());
  const t0 = Date.now();
  for (let i = 0; i < 12; i++) { await p.mouse.wheel({ deltaY: 240 }); await sl(40); }
  out.scroll = { ms: Date.now() - t0, ...(await p.evaluate(() => window.__stats())) };
  await p.evaluate(() => window.__reset());
}

// 3. Typing in the search field.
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
  for (const ch of "hero") { await p.keyboard.type(ch); await sl(160); }
  out.typing = { ...(await p.evaluate(() => window.__stats())), keyToPaint: await p.evaluate(() => window.__keys.slice()) };
  out.searchResult = await p.evaluate(() => (document.querySelector("[data-layer-id]") ? "rows shown" : "no rows"));
  for (let i = 0; i < 4; i++) await p.keyboard.press("Backspace");
  await sl(600);
  await p.evaluate(() => window.__reset());
}

// 4. Multi-select 20 rows.
const rows = await p.evaluate(() => [...document.querySelectorAll("[data-layer-id]")].slice(0, 20).map((e) => { const r = e.getBoundingClientRect(); return { id: e.getAttribute("data-layer-id"), x: r.left + Math.min(60, r.width / 2), y: r.top + r.height / 2 }; }));
if (rows.length) {
  await p.evaluate(() => window.__reset());
  const t0 = Date.now();
  await p.mouse.click(rows[0].x, rows[0].y);
  await p.keyboard.down("Shift");
  for (const r of rows.slice(1)) { await p.mouse.click(r.x, r.y); }
  await p.keyboard.up("Shift");
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  out.multiSelect = { rows: rows.length, ms: Date.now() - t0, ...(await p.evaluate(() => window.__stats())) };
  out.selection = await p.evaluate(() => (document.querySelector('[data-testid="selection-bar"]')?.innerText || "").replace(/\s+/g, " ").slice(0, 70));
}
await p.screenshot({ path: `/downloads/${prefix}-1-tree.png` });
console.log(JSON.stringify(out, null, 2));
await b.close();
