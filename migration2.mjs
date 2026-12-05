/**
 * The migration report in front of cross-project move and Alt-copy, and undo returning the active
 * project to where it was.
 *
 * Usage: node migration2.mjs <base-url> [prefix]
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const prefix = process.argv[3] || "mig2";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 300)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);
const report = { url: await p.evaluate(() => location.href) };

const state = () => p.evaluate(() => {
  const frames = [...document.querySelectorAll("[data-preview-body]")];
  return frames.map((frame) => {
    const cap = frame.closest(".relative.flex.min-h-0.flex-1.flex-col")?.querySelector("[data-caption]");
    const root = frame.querySelector("[data-forge-id]");
    return {
      project: (cap?.innerText || "").split("\n")[0]?.trim() ?? "?",
      editing: /Editing/.test(cap?.innerText || ""),
      count: root ? root.querySelectorAll("[data-forge-id]").length : 0,
      texts: root ? [...root.querySelectorAll("[data-forge-id]")].map((e) => (e.innerText || "").trim().replace(/\s+/g, " ").slice(0, 20)) : [],
    };
  });
});

const dialog = () => p.evaluate(() => {
  const d = document.querySelector('[data-testid="migration-report"]');
  if (!d) return null;
  const btn = d.querySelector('[data-testid="migration-apply"]');
  return {
    subtitle: (d.querySelector("header p")?.innerText || "").replace(/\s+/g, " ").trim(),
    button: (btn?.innerText || "").trim(),
    sides: [...d.querySelectorAll("section")].length,
  };
});

const click = async (testid) => {
  const at = await p.evaluate((id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, testid);
  if (!at) return false;
  await p.mouse.click(at.x, at.y);
  await sl(800);
  return true;
};

const drag = (srcId, opts) => p.evaluate(async ({ srcId, targetId, frameIndex, y, alt }) => {
  const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id);
  const s = byId(srcId);
  const t = targetId ? byId(targetId) : [...document.querySelectorAll("[data-preview-body]")][frameIndex];
  if (!s || !t) return { error: "missing" };
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  fire(s, "dragstart");
  await new Promise((r) => setTimeout(r, 100));
  const r = t.getBoundingClientRect();
  const cy = y ?? r.top + Math.min(r.height / 2, 20);
  for (let i = 0; i < 10; i++) { fire(t, "dragover", { clientX: r.left + r.width / 2, clientY: cy, altKey: Boolean(alt) }); await new Promise((res) => requestAnimationFrame(() => res())); }
  fire(t, "drop", { clientX: r.left + r.width / 2, clientY: cy, altKey: Boolean(alt) });
  fire(s, "dragend");
  await new Promise((res) => setTimeout(res, 800));
  return { ok: true };
}, opts ? { srcId, ...opts } : { srcId });

const undo = async () => {
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await p.keyboard.down("Control"); await p.keyboard.press("KeyZ"); await p.keyboard.up("Control");
  await sl(900);
};

const pick = await p.evaluate(() => {
  const leaves = (frame) => [...frame.querySelectorAll('[data-forge-type="Text"]')]
    .filter((e) => !e.querySelector("[data-forge-id]") && (e.innerText || "").trim().length > 2)
    .map((e) => { const r = e.getBoundingClientRect(); return { id: e.getAttribute("data-forge-id"), text: (e.innerText || "").trim().slice(0, 20), y: r.top }; })
    .filter((e) => e.y > 120);
  const frames = [...document.querySelectorAll("[data-preview-body]")];
  const f1 = frames[1].getBoundingClientRect();
  return { a: leaves(frames[0]), b: leaves(frames[1]), frame1Bottom: f1.bottom, frame1Top: f1.top };
});
const src = pick.a[1], dst = pick.b[1];

// --- A. Cross-project move onto empty space.
const beforeMove = await state();
report.move = { source: src.text, before: beforeMove.map((f) => ({ project: f.project, editing: f.editing, count: f.count })) };
await drag(src.id, { frameIndex: 1, y: pick.frame1Bottom - 6 });
report.move.dialog = await dialog();
report.move.staged = JSON.stringify((await state()).map((f) => f.count)) === JSON.stringify(beforeMove.map((f) => f.count));
await p.screenshot({ path: `/downloads/${prefix}-1-move-report.png` });
await click("migration-apply");
const afterMove = await state();
report.move.after = { counts: afterMove.map((f) => f.count), editing: afterMove.map((f) => f.editing), toast: await p.evaluate(() => (document.body.innerText.match(/(Moved|Copied)[^\n]{0,60}/) || [""])[0]) };
await undo();
const undoMove = await state();
report.move.undo = { counts: undoMove.map((f) => f.count), editing: undoMove.map((f) => f.editing), restored: JSON.stringify(undoMove.map((f) => f.count)) === JSON.stringify(beforeMove.map((f) => f.count)), activeBack: undoMove[0].editing && !undoMove[1].editing };
await p.screenshot({ path: `/downloads/${prefix}-2-move-undo.png` });

// --- B. Alt-copy across projects.
const beforeCopy = await state();
report.copy = { source: src.text, before: beforeCopy.map((f) => ({ project: f.project, editing: f.editing, count: f.count })) };
await drag(src.id, { targetId: dst.id, alt: true });
report.copy.dialog = await dialog();
await p.screenshot({ path: `/downloads/${prefix}-3-copy-report.png` });
await click("migration-apply");
const afterCopy = await state();
report.copy.after = { counts: afterCopy.map((f) => f.count), toast: await p.evaluate(() => (document.body.innerText.match(/(Moved|Copied)[^\n]{0,60}/) || [""])[0]) };
await undo();
const undoCopy = await state();
report.copy.undo = { counts: undoCopy.map((f) => f.count), restored: JSON.stringify(undoCopy.map((f) => f.count)) === JSON.stringify(beforeCopy.map((f) => f.count)) };

// --- C. Swap, and undo bringing the active project back.
const beforeSwap = await state();
report.swap = { before: beforeSwap.map((f) => ({ project: f.project, editing: f.editing })) };
await drag(src.id, { targetId: dst.id });
report.swap.dialog = await dialog();
await click("migration-apply");
report.swap.after = { editing: (await state()).map((f) => f.editing) };
await undo();
const undoSwap = await state();
report.swap.undo = { editing: undoSwap.map((f) => f.editing), activeBack: undoSwap[0].editing && !undoSwap[1].editing };
await p.screenshot({ path: `/downloads/${prefix}-4-swap-undo.png` });

console.log(JSON.stringify(report, null, 1));
await b.close();
