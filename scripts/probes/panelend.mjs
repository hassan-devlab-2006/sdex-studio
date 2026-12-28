/**
 * The end of the left panel: no permanent Undo/Redo/Duplicate/Delete block, Undo and Redo in the
 * canvas toolbar with their shortcuts, Duplicate and Delete only with a selection, zoom at the
 * canvas end of the bottom bar, and each panel header naming where you are.
 *
 * Usage: node panelend.mjs <base-url> [prefix]
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const prefix = process.argv[3] || "panelend";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 300)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);
const report = { url: await p.evaluate(() => location.href) };

const panelText = () => p.evaluate(() => (document.querySelector('aside[aria-label="Project controls"]')?.innerText || "").replace(/\s+/g, " "));
const order = () => p.evaluate(() => {
  const frame = document.querySelector("[data-preview-body]");
  const root = frame?.querySelector("[data-forge-id]");
  return root ? [...root.querySelectorAll("[data-forge-id]")].map((e) => e.getAttribute("data-forge-id")) : [];
});

// --- 1. Nothing selected.
await p.evaluate(() => { const f = document.querySelector("[data-preview-body]"); f?.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
await p.keyboard.press("Escape");
await sl(600);
report.nothingSelected = {
  panelHasUndo: /Undo|Redo|Duplicate|Delete/.test(await panelText()),
  selectionBar: await p.evaluate(() => Boolean(document.querySelector('[data-testid="selection-bar"]'))),
  panelTail: (await panelText()).slice(-120),
  toolbar: await p.evaluate(() => {
    const u = document.querySelector('[data-testid="tb-undo"]');
    const r = document.querySelector('[data-testid="tb-redo"]');
    return {
      undo: u ? { text: (u.innerText || "").replace(/\s+/g, " ").trim(), disabled: u.disabled, visible: u.getBoundingClientRect().width > 2 } : null,
      redo: r ? { text: (r.innerText || "").replace(/\s+/g, " ").trim(), disabled: r.disabled, visible: r.getBoundingClientRect().width > 2 } : null,
    };
  }),
  zoom: await p.evaluate(() => {
    const z = document.querySelector('[data-testid="canvas-zoom"]');
    const panel = document.querySelector('aside[aria-label="Project controls"]');
    if (!z) return null;
    const zr = z.getBoundingClientRect(), pr = panel.getBoundingClientRect();
    return { text: (z.innerText || "").replace(/\s+/g, " ").trim(), left: Math.round(zr.left), panelRight: Math.round(pr.right), beyondPanel: zr.left > pr.right };
  }),
};
await p.screenshot({ path: `/downloads/${prefix}-1-nothing-selected.png` });

// --- 2. A selection: Duplicate and Delete appear.
const pick = await p.evaluate(() => {
  const frame = document.querySelector("[data-preview-body]");
  const leaves = [...frame.querySelectorAll('[data-forge-type="Text"]')]
    .filter((e) => !e.querySelector("[data-forge-id]") && (e.innerText || "").trim().length > 2)
    .map((e) => { const r = e.getBoundingClientRect(); return { id: e.getAttribute("data-forge-id"), x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 20), top: r.top, height: r.height, text: (e.innerText || "").trim().slice(0, 24) }; })
    .filter((e) => e.y > 120);
  return leaves;
});
await p.mouse.click(pick[0].x, pick[0].y);
await sl(700);
report.selection = await p.evaluate(() => {
  const bar = document.querySelector('[data-testid="selection-bar"]');
  const dup = document.querySelector('[data-testid="sb-add"]');
  const del = document.querySelector('[data-testid="sb-remove"]');
  return {
    barVisible: Boolean(bar && bar.getBoundingClientRect().width > 2),
    duplicate: dup ? { label: dup.getAttribute("aria-label"), text: (dup.innerText || "").replace(/\s+/g, " ").trim() } : null,
    delete: del ? { label: del.getAttribute("aria-label"), text: (del.innerText || "").replace(/\s+/g, " ").trim() } : null,
    panelHasUndo: /Undo|Redo|Duplicate|Delete/.test((document.querySelector('aside[aria-label="Project controls"]')?.innerText || "")),
  };
});
await p.screenshot({ path: `/downloads/${prefix}-2-selection.png` });

// --- 3. A move, then Undo and Redo from the toolbar.
const before = await order();
const src = pick[0], dst = pick[pick.length - 1];
await p.evaluate(async ({ srcId, dstId, y }) => {
  const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id);
  const s = byId(srcId), t = byId(dstId);
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  fire(s, "dragstart");
  await new Promise((r) => setTimeout(r, 100));
  const r = t.getBoundingClientRect();
  for (let i = 0; i < 10; i++) { fire(t, "dragover", { clientX: r.left + r.width / 2, clientY: y }); await new Promise((res) => requestAnimationFrame(() => res())); }
  fire(t, "drop", { clientX: r.left + r.width / 2, clientY: y });
  fire(s, "dragend");
  await new Promise((res) => setTimeout(res, 700));
}, { srcId: src.id, dstId: dst.id, y: dst.top + dst.height - 2 });
await sl(500);
report.afterMove = { order: await order(), toast: await p.evaluate(() => (document.body.innerText.match(/(Moved|Copied|Swapped)[^\n]{0,60}/) || [""])[0]) };
report.afterMove.changed = JSON.stringify(report.afterMove.order) !== JSON.stringify(before);
report.afterMove.toolbar = await p.evaluate(() => {
  const u = document.querySelector('[data-testid="tb-undo"]');
  const r = document.querySelector('[data-testid="tb-redo"]');
  return { undoDisabled: u?.disabled, redoDisabled: r?.disabled, undoText: (u?.innerText || "").replace(/\s+/g, " ").trim() };
});
await p.screenshot({ path: `/downloads/${prefix}-3-after-move.png` });

const clickToolbar = async (testid) => {
  const at = await p.evaluate((id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, testid);
  if (!at) return false;
  await p.mouse.click(at.x, at.y);
  await sl(700);
  return true;
};
report.undo = { clicked: await clickToolbar("tb-undo"), order: await order() };
report.undo.restored = JSON.stringify(report.undo.order) === JSON.stringify(before);
await p.screenshot({ path: `/downloads/${prefix}-4-undo.png` });
report.redo = { clicked: await clickToolbar("tb-redo"), order: await order() };
report.redo.reapplied = JSON.stringify(report.redo.order) === JSON.stringify(report.afterMove.order);
await p.screenshot({ path: `/downloads/${prefix}-5-redo.png` });

// --- 4. Panel headers name the destination.
report.headers = {};
for (const [label, want] of [["Library", "Library"], ["Characters", "Characters"], ["Projects", "PROJECTS"]]) {
  const at = await p.evaluate((want2) => {
    const btn = [...document.querySelectorAll('nav[aria-label="Workspace"] button')].find((x) => (x.getAttribute("title") || "").trim() === want2);
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, label);
  if (!at) { report.headers[label] = "no rail button"; continue; }
  await p.mouse.click(at.x, at.y);
  await sl(1100);
  report.headers[label] = await p.evaluate(() => {
    const aside = document.querySelector('aside[aria-label="Library"], aside[aria-label="Projects"]');
    return aside ? (aside.querySelector('[data-testid="panel-header"]')?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 40) : "no panel";
  });
  if (label === "Characters") await p.screenshot({ path: `/downloads/${prefix}-6-characters-header.png` });
}

console.log(JSON.stringify(report, null, 1));
await b.close();
