/**
 * A drag in the layer tree: does it carry the whole selection, in document order, as one undo
 * step, and does a tree drag that crosses into another project travel the canvas path?
 *
 * Usage: node treedrag.mjs <base-url> [prefix]
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const step = (m) => console.log("STEP", m);
const withTimeout = (promise, ms, label) => Promise.race([
  promise,
  new Promise((_, rej) => setTimeout(() => rej(new Error(`timeout: ${label}`)), ms)),
]);
const base = process.argv[2] || "http://localhost:3100";
const prefix = process.argv[3] || "tdrag";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 300)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);

const report = { url: await p.evaluate(() => location.href) };

// The Layers tab of the build panel.
const tabAt = await p.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find((x) => (x.textContent || "").trim().toLowerCase() === "layers");
  if (!btn) return null;
  const r = btn.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
});
if (!tabAt) { console.log("NO LAYERS TAB"); await b.close(); process.exit(1); }
await p.mouse.click(tabAt.x, tabAt.y);
await sl(800);

const rows = () => p.evaluate(() => [...document.querySelectorAll("[data-layer-id]")].map((e) => {
  const r = e.getBoundingClientRect();
  const handle = e.children[1];
  const hr = handle ? handle.getBoundingClientRect() : r;
  return {
    id: e.getAttribute("data-layer-id"),
    name: (e.children[2]?.textContent || "").trim(),
    selected: e.getAttribute("aria-selected") === "true",
    x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top, h: r.height,
    hx: hr.left + hr.width / 2, hy: hr.top + hr.height / 2,
  };
}));

const frameOrder = (i = 0) => p.evaluate((idx) => {
  const f = [...document.querySelectorAll("[data-preview-body]")][idx];
  return f ? [...f.querySelectorAll("[data-forge-id]")].map((e) => e.getAttribute("data-forge-id")) : [];
}, i);

const clickMode = async (label) => {
  const at = await p.evaluate((want) => {
    const btn = [...document.querySelectorAll("button")].find((x) => (x.textContent || "").trim() === want);
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, label);
  if (at) await p.mouse.click(at.x, at.y);
  await sl(300);
};

const undo = async () => {
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await p.keyboard.down("Control"); await p.keyboard.press("KeyZ"); await p.keyboard.up("Control");
  await sl(800);
};

let list = await rows();
report.treeRows = list.slice(0, 8).map((r) => r.name);
const find = (label) => list.find((r) => r.name === label);
const a = find("Chats") || find("chats"), bb = find("Projects") || find("projects"), target = find("Recents") || find("recents") || list[list.length - 1];
if (!a || !bb || !target) { console.log("NO ROWS", JSON.stringify(report.treeRows)); await b.close(); process.exit(1); }

// Two rows selected the way the panel selects them.
await p.mouse.click(a.x, a.y);
await sl(300);
await p.keyboard.down("Shift");
await p.mouse.click(bb.x, bb.y);
await p.keyboard.up("Shift");
await sl(500);
list = await rows();
report.selectedAfterPick = list.filter((r) => r.selected).map((r) => r.name);
report.orderBefore = list.map((r) => r.name);
report.canvasBefore = await frameOrder(0);
await p.screenshot({ path: `/downloads/${prefix}-1-tree-selected.png` });

// 1. Drag the selected row onto another row, inside the tree.
step("tree drag");
report.treeDrag = await p.evaluate(async ({ sourceId, targetId }) => {
  const row = (id) => document.querySelector(`[data-layer-id="${id}"]`);
  const src = row(sourceId), dst = row(targetId);
  if (!src || !dst) return { error: "missing" };
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  const handle = src.children[1] || src;
  const hr = handle.getBoundingClientRect(), dr = dst.getBoundingClientRect();
  fire(handle, "dragstart", { clientX: hr.left + 4, clientY: hr.top + 4 });
  await new Promise((r) => setTimeout(r, 120));
  for (let i = 0; i < 8; i++) {
    fire(dst, "dragenter", { clientX: dr.left + 40, clientY: dr.top + 3 });
    fire(dst, "dragover", { clientX: dr.left + 40, clientY: dr.top + 3 });
    await new Promise((r) => setTimeout(r, 40));
  }
  fire(dst, "drop", { clientX: dr.left + 40, clientY: dr.top + 3 });
  fire(handle, "dragend", { clientX: dr.left + 40, clientY: dr.top + 3 });
  await new Promise((r) => setTimeout(r, 500));
  return { types: [...(dt.types || [])], toast: (document.body.innerText.match(/(Moved|Copied|Swapped)[^\n]{0,40}/) || [""])[0] };
}, { sourceId: a.id, targetId: target.id });
await sl(900);
list = await rows();
report.orderAfter = list.map((r) => r.name);
report.canvasAfter = await frameOrder(0);
const idx = (arr, v) => arr.indexOf(v);
report.treeResult = {
  a: idx(report.orderAfter, a.name), b: idx(report.orderAfter, bb.name), t: idx(report.orderAfter, target.name),
  adjacent: Math.abs(idx(report.orderAfter, a.name) - idx(report.orderAfter, bb.name)) === 1,
  inOrder: idx(report.orderAfter, a.name) < idx(report.orderAfter, bb.name),
  moved: JSON.stringify(report.orderAfter) !== JSON.stringify(report.orderBefore),
};
await p.screenshot({ path: `/downloads/${prefix}-2-tree-dragged.png` });
await undo();
report.orderAfterUndo = (await rows()).map((r) => r.name);
report.canvasAfterUndo = await frameOrder(0);
report.undoRestores = JSON.stringify(report.orderAfterUndo) === JSON.stringify(report.orderBefore);
await p.screenshot({ path: `/downloads/${prefix}-3-tree-undo.png` });

console.log(JSON.stringify(report, null, 1));
await b.close();
