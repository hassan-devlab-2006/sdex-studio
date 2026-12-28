/**
 * Dragging a multi-selection: does it move all of it, as one undo step, keeping their order, and
 * does a single-block drag still behave exactly as before (including the insertion line)?
 *
 * Usage: node multidrag.mjs <base-url> [prefix]
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const prefix = process.argv[3] || "mdrag";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 300)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);

const report = { url: await p.evaluate(() => location.href) };

// Move mode, not the default Swap mode: this is about dragging blocks to a new place.
const modeAt = await p.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find((x) => (x.textContent || "").trim() === "Move");
  if (!btn) return null;
  const r = btn.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
});
if (modeAt) await p.mouse.click(modeAt.x, modeAt.y);
await sl(400);
report.dragMode = await p.evaluate(() => [...document.querySelectorAll("button")].filter((x) => ["Swap", "Copy", "Move"].includes((x.textContent || "").trim())).map((x) => `${(x.textContent || "").trim()}:${x.getAttribute("aria-pressed")}`));

/** The order inside one parent, plus where a given id sits, read from the canvas. */
const place = (ids) => p.evaluate((want) => {
  const find = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id) || null;
  const first = find(want[0]);
  const parent = first?.parentElement?.closest("[data-forge-id]");
  const kids = parent ? [...parent.children].filter((c) => c.matches?.("[data-forge-id]")).map((c) => c.getAttribute("data-forge-id")) : [];
  return {
    parent: parent ? parent.getAttribute("data-forge-id") : null,
    order: kids,
    at: Object.fromEntries(want.map((id) => [id, kids.indexOf(id)])),
    selected: [...document.querySelectorAll('[data-selected="true"]')].map((e) => e.getAttribute("data-forge-id")),
  };
}, ids);

// Two sibling text labels low enough to be clickable, and a sibling text label below them to drop onto.
const pick = await p.evaluate(() => {
  const all = [...document.querySelectorAll("[data-forge-id]")];
  const kidsOf = (el) => [...el.children].filter((c) => c.matches?.("[data-forge-id]"));
  for (const parent of all) {
    const kids = kidsOf(parent).filter((c) => !kidsOf(c).length && c.getAttribute("data-forge-type") === "Text" && (c.innerText || "").trim().length > 2);
    if (kids.length < 3) continue;
    const rects = kids.map((c) => c.getBoundingClientRect());
    if (!rects.every((r) => r.width > 40 && r.top > 120 && r.height > 10)) continue;
    const a = kids[0], b = kids[1], target = kids[kids.length - 1];
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(), rt = target.getBoundingClientRect();
    return {
      parent: parent.getAttribute("data-forge-id"),
      a: { id: a.getAttribute("data-forge-id"), text: (a.innerText || "").trim(), x: ra.left + ra.width / 2, y: ra.top + ra.height / 2 },
      b: { id: b.getAttribute("data-forge-id"), text: (b.innerText || "").trim(), x: rb.left + rb.width / 2, y: rb.top + rb.height / 2 },
      target: { id: target.getAttribute("data-forge-id"), text: (target.innerText || "").trim(), x: rt.left + rt.width / 2, y: rt.top + 3 },
    };
  }
  return null;
});
if (!pick) { console.log("NO PAIR"); await b.close(); process.exit(1); }
report.pick = pick;

const drag = (sourceId, targetId, y) => p.evaluate(async ({ sourceId, targetId, y }) => {
  const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id) || null;
  const source = byId(sourceId), target = byId(targetId);
  if (!source || !target) return { error: "missing", sourceId, targetId };
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  fire(source, "dragstart");
  await new Promise((r) => setTimeout(r, 80));
  const r = target.getBoundingClientRect();
  for (let i = 0; i < 12; i++) { fire(target, "dragover", { clientX: r.left + r.width / 2, clientY: y }); await new Promise((res) => requestAnimationFrame(() => res())); }
  const line = target.getAttribute("data-drop");
  fire(target, "drop", { clientX: r.left + r.width / 2, clientY: y });
  fire(source, "dragend");
  await new Promise((res) => setTimeout(res, 500));
  const toast = (document.body.innerText.match(/(Swapped|Moved|Copied|Grouped|Ungrouped)[^\n]{0,50}/) || [""])[0];
  return { line, toast };
}, { sourceId, targetId, y });

// 1. A single block first, on a clean page: it must move on its own, with the insertion line.
await p.mouse.click(pick.a.x, pick.a.y);
await sl(400);
report.beforeSingle = await place([pick.a.id, pick.b.id]);
report.dragSingle = await drag(pick.a.id, pick.target.id, pick.target.y);
await sl(700);
report.afterSingle = await place([pick.a.id, pick.b.id]);
report.singleMovedOnlyOne =
  report.afterSingle.at[pick.a.id] !== report.beforeSingle.at[pick.a.id] &&
  report.afterSingle.at[pick.b.id] === report.beforeSingle.at[pick.b.id];
await p.screenshot({ path: `/downloads/${prefix}-1-single.png` });

await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
await p.keyboard.down("Control"); await p.keyboard.press("KeyZ"); await p.keyboard.up("Control");
await sl(800);
report.afterUndoSingle = await place([pick.a.id, pick.b.id]);

// 2. Both selected, dragged together.
await p.mouse.click(pick.a.x, pick.a.y);
await sl(350);
await p.keyboard.down("Shift");
await p.mouse.click(pick.b.x, pick.b.y);
await p.keyboard.up("Shift");
await sl(500);
report.beforeDrag = await place([pick.a.id, pick.b.id]);
report.beforeSelected = report.beforeDrag.selected;
await p.screenshot({ path: `/downloads/${prefix}-2-selected.png` });

report.dragMulti = await drag(pick.a.id, pick.target.id, pick.target.y);
await sl(700);
report.afterDrag = await place([pick.a.id, pick.b.id]);
const before = report.beforeDrag.at, after = report.afterDrag.at;
report.bothMoved = before[pick.a.id] !== after[pick.a.id] && before[pick.b.id] !== after[pick.b.id];
report.adjacentAfter = Math.abs(after[pick.a.id] - after[pick.b.id]) === 1;
report.orderKept = after[pick.a.id] < after[pick.b.id];
report.landedBeforeTarget = after[pick.a.id] < after[pick.target.id] && after[pick.b.id] < after[pick.target.id];
await p.screenshot({ path: `/downloads/${prefix}-3-dragged.png` });

// 3. One undo puts both back.
await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
await p.keyboard.down("Control"); await p.keyboard.press("KeyZ"); await p.keyboard.up("Control");
await sl(800);
report.afterUndo = await place([pick.a.id, pick.b.id]);
report.undoRestoresBoth = JSON.stringify(report.afterUndo.order) === JSON.stringify(report.beforeDrag.order);
await p.screenshot({ path: `/downloads/${prefix}-4-undo.png` });

console.log(JSON.stringify(report, null, 1));
await b.close();
