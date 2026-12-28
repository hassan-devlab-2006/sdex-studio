/**
 * The four drag gestures with no mode switch: in-page move, cross-project swap (naming both
 * blocks), cross-project move onto empty space, and Alt-copy. Each one must be a single undo step.
 *
 * Usage: node gesture.mjs <base-url> [prefix]
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const prefix = process.argv[3] || "gesture";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 300)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);

const report = { url: await p.evaluate(() => location.href) };

/** Every block in a preview, in document order, with its text. */
const frameState = () =>
  p.evaluate(() => [...document.querySelectorAll("[data-preview-body]")].map((frame) => ({
    nodes: [...frame.querySelectorAll("[data-forge-id]")].map((e) => ({
      id: e.getAttribute("data-forge-id"),
      type: e.getAttribute("data-forge-type"),
      text: (e.innerText || "").trim().replace(/\s+/g, " ").slice(0, 30),
    })),
  })));

const toast = () => p.evaluate(() => (document.body.innerText.match(/(Swapped|Moved|Copied|Grouped|Ungrouped)[^\n]{0,70}/) || [""])[0]);
const hint = () => p.evaluate(() => (document.querySelector('[data-testid="drop-hint"]')?.textContent || "").trim());

const undo = async () => {
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await p.keyboard.down("Control"); await p.keyboard.press("KeyZ"); await p.keyboard.up("Control");
  await sl(700);
};

/** Start a drag from a block; returns the block ids that got the dashed ring. */
const dragStart = (sourceId) => p.evaluate(async (id) => {
  const src = [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id);
  if (!src) return { error: "no source" };
  window.__dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: window.__dt, ...extra }));
  window.__fire = fire;
  fire(src, "dragstart");
  await new Promise((r) => setTimeout(r, 120));
  return { ringed: [...document.querySelectorAll('[data-dragsource="true"]')].map((e) => e.getAttribute("data-forge-id")) };
}, sourceId);

/** Hover a block (or a whole preview when targetId is null) with Alt optionally held. */
const hover = (targetId, opts = {}) => p.evaluate(async ({ targetId, frameIndex, y, alt }) => {
  const target = targetId
    ? [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === targetId)
    : [...document.querySelectorAll("[data-preview-body]")][frameIndex];
  if (!target) return { error: "no target" };
  const r = target.getBoundingClientRect();
  const cy = y ?? r.top + Math.min(r.height / 2, 40);
  for (let i = 0; i < 10; i++) {
    window.__fire(target, "dragover", { clientX: r.left + r.width / 2, clientY: cy, altKey: Boolean(alt) });
    await new Promise((res) => requestAnimationFrame(() => res()));
  }
  await new Promise((res) => setTimeout(res, 250));
  return {
    hint: (document.querySelector('[data-testid="drop-hint"]')?.textContent || "").trim(),
    ringed: [...document.querySelectorAll('[data-dragsource="true"]')].map((e) => e.getAttribute("data-forge-id")),
    marked: [...document.querySelectorAll('[data-drop]')].map((e) => e.getAttribute("data-forge-id")),
  };
}, { targetId, frameIndex: opts.frameIndex ?? null, y: opts.y ?? null, alt: opts.alt ?? false });

const drop = (targetId, opts = {}) => p.evaluate(async ({ targetId, frameIndex, y, alt }) => {
  const target = targetId
    ? [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === targetId)
    : [...document.querySelectorAll("[data-preview-body]")][frameIndex];
  const r = target.getBoundingClientRect();
  const cy = y ?? r.top + Math.min(r.height / 2, 40);
  window.__fire(target, "dragover", { clientX: r.left + r.width / 2, clientY: cy, altKey: Boolean(alt) });
  window.__fire(target, "drop", { clientX: r.left + r.width / 2, clientY: cy, altKey: Boolean(alt) });
  await new Promise((res) => setTimeout(res, 700));
  return { toast: (document.body.innerText.match(/(Swapped|Moved|Copied|Grouped|Ungrouped)[^\n]{0,70}/) || [""])[0] };
}, { targetId, frameIndex: opts.frameIndex ?? null, y: opts.y ?? null, alt: opts.alt ?? false });

const endDrag = () => p.evaluate(async () => {
  const src = [...document.querySelectorAll("[data-forge-id]")][0];
  if (src && window.__fire) window.__fire(src, "dragend");
  await new Promise((r) => setTimeout(r, 200));
});

// Pick one leaf Text block in each preview, plus a sibling in the first preview for the in-page move.
const pick = await p.evaluate(() => {
  const frames = [...document.querySelectorAll("[data-preview-body]")];
  const leaves = (frame) => [...frame.querySelectorAll('[data-forge-type="Text"]')]
    .filter((e) => !e.querySelector("[data-forge-id]") && (e.innerText || "").trim().length > 2)
    .map((e) => {
      const r = e.getBoundingClientRect();
      return { id: e.getAttribute("data-forge-id"), text: (e.innerText || "").trim().replace(/\s+/g, " ").slice(0, 30), x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top, height: r.height, parent: e.parentElement?.closest("[data-forge-id]")?.getAttribute("data-forge-id") ?? null };
    })
    .filter((e) => e.height > 8 && e.x > 0);
  return { frames: frames.length, a: leaves(frames[0]), b: leaves(frames[1] || frames[0]) };
});
report.pick = { frames: pick.frames, a: pick.a.slice(0, 4).map((x) => x.text), b: pick.b.slice(0, 4).map((x) => x.text) };
if (pick.a.length < 2) { console.log(JSON.stringify({ error: "not enough blocks", report }, null, 1)); await b.close(); process.exit(1); }

const select = async (id) => {
  const at = await p.evaluate((want) => {
    const el = [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === want);
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 20) };
  }, id);
  await p.mouse.click(at.x, at.y);
  await sl(400);
};

// ---- 1. In-page move: drag a block onto a sibling's lower edge, insertion line and all.
const moveSource = pick.a[0], moveTarget = pick.a[pick.a.length - 1];
await select(moveSource.id);
report.inPage = { before: (await frameState())[0].nodes.map((n) => n.text).slice(0, 8), source: moveSource.text, target: moveTarget.text };
report.inPage.start = await dragStart(moveSource.id);
report.inPage.hover = await hover(moveTarget.id, { y: moveTarget.top + moveTarget.height - 2 });
await p.screenshot({ path: `/downloads/${prefix}-1-inpage-middrag.png` });
report.inPage.drop = await drop(moveTarget.id, { y: moveTarget.top + moveTarget.height - 2 });
await endDrag();
await sl(400);
report.inPage.after = (await frameState())[0].nodes.map((n) => n.text).slice(0, 8);
await p.screenshot({ path: `/downloads/${prefix}-2-inpage-after.png` });
await undo();
report.inPage.afterUndo = (await frameState())[0].nodes.map((n) => n.text).slice(0, 8);
report.inPage.undoRestores = JSON.stringify(report.inPage.afterUndo) === JSON.stringify(report.inPage.before);

// ---- 2. Cross-project swap: a block in preview 1 onto a block in preview 2.
const swapSource = pick.a[1], swapTarget = pick.b[1] ?? pick.b[0];
const beforeBoth = await frameState();
await select(swapSource.id);
report.swap = { source: swapSource.text, target: swapTarget.text, before0: beforeBoth[0].nodes.map((n) => n.text).slice(0, 6), before1: beforeBoth[1].nodes.map((n) => n.text).slice(0, 6) };
report.swap.start = await dragStart(swapSource.id);
report.swap.hover = await hover(swapTarget.id);
await p.screenshot({ path: `/downloads/${prefix}-3-swap-middrag.png` });
report.swap.drop = await drop(swapTarget.id);
await endDrag();
await sl(500);
const afterSwap = await frameState();
report.swap.after0 = afterSwap[0].nodes.map((n) => n.text).slice(0, 6);
report.swap.after1 = afterSwap[1].nodes.map((n) => n.text).slice(0, 6);
report.swap.sourceLeftHome = !afterSwap[0].nodes.some((n) => n.id === swapSource.id);
report.swap.targetLeftHome = !afterSwap[1].nodes.some((n) => n.id === swapTarget.id);
report.swap.targetTextInFirst = afterSwap[0].nodes.some((n) => n.text === swapTarget.text);
report.swap.sourceTextInSecond = afterSwap[1].nodes.some((n) => n.text === swapSource.text);
await p.screenshot({ path: `/downloads/${prefix}-4-swap-after.png` });
await undo();
const afterSwapUndo = await frameState();
report.swap.undoRestores =
  JSON.stringify(afterSwapUndo.map((f) => f.nodes.map((n) => n.id))) === JSON.stringify(beforeBoth.map((f) => f.nodes.map((n) => n.id)));
await p.screenshot({ path: `/downloads/${prefix}-5-swap-undo.png` });

// ---- 3. Cross-project move onto empty space in the other preview.
const moveOut = pick.a[0];
const beforeMove = await frameState();
await select(moveOut.id);
report.crossMove = { source: moveOut.text, before0Count: beforeMove[0].nodes.length, before1Count: beforeMove[1].nodes.length };
report.crossMove.start = await dragStart(moveOut.id);
const frame2 = await p.evaluate(() => {
  const f = [...document.querySelectorAll("[data-preview-body]")][1];
  const r = f.getBoundingClientRect();
  return { top: r.top, bottom: r.bottom, height: r.height };
});
report.crossMove.hover = await hover(null, { frameIndex: 1, y: frame2.bottom - 6 });
await p.screenshot({ path: `/downloads/${prefix}-6-crossmove-middrag.png` });
report.crossMove.drop = await drop(null, { frameIndex: 1, y: frame2.bottom - 6 });
await endDrag();
await sl(500);
const afterMove = await frameState();
report.crossMove.after0Count = afterMove[0].nodes.length;
report.crossMove.after1Count = afterMove[1].nodes.length;
report.crossMove.goneFromSource = !afterMove[0].nodes.some((n) => n.id === moveOut.id);
report.crossMove.presentInTarget = afterMove[1].nodes.some((n) => n.text === moveOut.text);
await p.screenshot({ path: `/downloads/${prefix}-7-crossmove-after.png` });
await undo();
report.crossMove.undoRestores =
  JSON.stringify((await frameState()).map((f) => f.nodes.map((n) => n.id))) === JSON.stringify(beforeMove.map((f) => f.nodes.map((n) => n.id)));

// ---- 4. Alt held: copy instead of swap or move.
const copySource = pick.a[1];
const beforeCopy = await frameState();
await select(copySource.id);
report.altCopy = { source: copySource.text, before0Count: beforeCopy[0].nodes.length, before1Count: beforeCopy[1].nodes.length };
report.altCopy.start = await dragStart(copySource.id);
report.altCopy.hover = await hover(pick.b[0].id, { alt: true });
await p.screenshot({ path: `/downloads/${prefix}-8-altcopy-middrag.png` });
report.altCopy.drop = await drop(pick.b[0].id, { alt: true });
await endDrag();
await sl(500);
const afterCopy = await frameState();
report.altCopy.after0Count = afterCopy[0].nodes.length;
report.altCopy.after1Count = afterCopy[1].nodes.length;
report.altCopy.sourceKept = afterCopy[0].nodes.some((n) => n.id === copySource.id);
report.altCopy.copyLanded = afterCopy[1].nodes.some((n) => n.text === copySource.text && n.id !== copySource.id);
await p.screenshot({ path: `/downloads/${prefix}-9-altcopy-after.png` });
await undo();
report.altCopy.undoRestores =
  JSON.stringify((await frameState()).map((f) => f.nodes.map((n) => n.id))) === JSON.stringify(beforeCopy.map((f) => f.nodes.map((n) => n.id)));
await p.screenshot({ path: `/downloads/${prefix}-10-altcopy-undo.png` });

report.toolbarHasNoMode = await p.evaluate(() => !/Drag mode/.test(document.body.innerText));
console.log(JSON.stringify(report, null, 1));
await b.close();
