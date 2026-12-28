/**
 * The same two gestures, staged so both projects are visible in one frame: the source loses the
 * blocks, the target's top gains them. Screenshots only; multix.mjs is the measurement.
 *
 * Usage: node multixdemo.mjs <base-url> <prefix>
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const prefix = process.argv[3] || "mxdemo";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 300)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);

const clickMode = async (label) => {
  const at = await p.evaluate((want) => {
    const btn = [...document.querySelectorAll("button")].find((x) => (x.textContent || "").trim() === want);
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, label);
  if (at) await p.mouse.click(at.x, at.y);
  await sl(350);
};

/** Two text blocks inside the sidebar of frame 0, and the first nav item of frame 1. */
const pick = await p.evaluate(() => {
  const frames = [...document.querySelectorAll("[data-preview-body]")];
  const all0 = [...frames[0].querySelectorAll("[data-forge-id]")];
  const all1 = [...(frames[1] || frames[0]).querySelectorAll("[data-forge-id]")];
  // Whole rows, not the labels inside them: click the row's own padding so the row is what travels.
  const rowFor = (label) => {
    const text = all0.find((e) => e.getAttribute("data-forge-type") === "Text" && (e.innerText || "").trim() === label);
    if (!text) return null;
    let row = text.parentElement;
    while (row && row.getAttribute?.("data-forge-type") !== "Row") row = row.parentElement;
    if (!row) return null;
    const r = row.getBoundingClientRect();
    return { id: row.getAttribute("data-forge-id"), label, x: r.right - 5, y: r.top + r.height / 2, top: r.top };
  };
  const a = rowFor("Chats"), bb = rowFor("Projects");
  const textNodes = all1
    .filter((e) => e.getAttribute("data-forge-type") === "Text" && (e.innerText || "").trim().length > 8)
    .map((e) => { const r = e.getBoundingClientRect(); return { id: e.getAttribute("data-forge-id"), text: (e.innerText || "").trim().slice(0, 24), x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top, w: r.width }; });
  const target = textNodes.find((t) => /happening/.test(t.text)) || textNodes[0];
  if (!a || !bb || !target) return { fail: true, frames: frames.length, labels: all0.slice(0, 6).map((e) => e.getAttribute("data-forge-type")) };
  return { a, b: bb, target };
});
if (!pick || pick.fail) { console.log("NO PICK", JSON.stringify(pick)); await b.close(); process.exit(1); }
console.log("PICK", JSON.stringify(pick));

const selectTwo = async () => {
  await p.mouse.click(pick.a.x, pick.a.y);
  await sl(350);
  await p.keyboard.down("Shift");
  await p.mouse.click(pick.b.x, pick.b.y);
  await p.keyboard.up("Shift");
  await sl(450);
};

const drop = (sourceId, targetId, y) => p.evaluate(async ({ sourceId, targetId, y }) => {
  const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id) || null;
  const source = byId(sourceId), target = byId(targetId);
  if (!source || !target) return { error: "missing" };
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  fire(source, "dragstart");
  await new Promise((r) => setTimeout(r, 80));
  const r = target.getBoundingClientRect();
  for (let i = 0; i < 12; i++) { fire(target, "dragover", { clientX: r.left + r.width / 2, clientY: y }); await new Promise((res) => requestAnimationFrame(() => res())); }
  fire(target, "drop", { clientX: r.left + r.width / 2, clientY: y });
  fire(source, "dragend");
  await new Promise((res) => setTimeout(res, 700));
  return { toast: (document.body.innerText.match(/(Swapped|Moved|Copied|Grouped|Ungrouped)[^\n]{0,60}/) || [""])[0] };
}, { sourceId, targetId, y });

const undo = async () => {
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await p.keyboard.down("Control"); await p.keyboard.press("KeyZ"); await p.keyboard.up("Control");
  await sl(800);
};

// Copy: the whole selection is copied into the target project, originals stay.
await clickMode("Copy");
await selectTwo();
await p.screenshot({ path: `/downloads/${prefix}-c1-selected.png` });
console.log("COPY", JSON.stringify(await drop(pick.a.id, pick.target.id, pick.target.top + 2)));
await p.screenshot({ path: `/downloads/${prefix}-c2-copied.png` });
await undo();
await p.screenshot({ path: `/downloads/${prefix}-c3-undo.png` });

// Move: the whole selection leaves the source and lands in the target.
await clickMode("Move");
await selectTwo();
await p.screenshot({ path: `/downloads/${prefix}-m1-selected.png` });
console.log("MOVE", JSON.stringify(await drop(pick.a.id, pick.target.id, pick.target.top + 2)));
await p.screenshot({ path: `/downloads/${prefix}-m2-moved.png` });
await undo();
await p.screenshot({ path: `/downloads/${prefix}-m3-undo.png` });

await b.close();
