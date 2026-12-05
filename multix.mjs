/**
 * Copy mode with a multi-selection, and Move mode across projects with a multi-selection.
 * Does the whole selection travel, in document order, as one undo step, and does the source
 * project lose exactly those blocks (Move) or keep all of them (Copy)?
 *
 * Usage: node multix.mjs <base-url> [prefix]
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const prefix = process.argv[3] || "multix";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 300)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);

const report = { url: await p.evaluate(() => location.href) };

const clickMode = async (label) => {
  const at = await p.evaluate((want) => {
    const btn = [...document.querySelectorAll("button")].find((x) => (x.textContent || "").trim() === want);
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, label);
  if (at) await p.mouse.click(at.x, at.y);
  await sl(350);
  return Boolean(at);
};

const frames = () => p.evaluate(() => [...document.querySelectorAll("[data-preview-body]")].map((frame) => {
  const root = frame.querySelector("[data-forge-id]");
  const kidsOf = (el) => [...el.children].filter((c) => c.matches?.("[data-forge-id]"));
  return {
    root: root?.getAttribute("data-forge-id") ?? null,
    order: root ? kidsOf(root).map((c) => c.getAttribute("data-forge-id")) : [],
    texts: root ? kidsOf(root).map((c) => (c.innerText || "").trim().slice(0, 24)) : [],
  };
}));

/** Every block id inside one frame, in document order. */
const frameOrder = (frameIndex) => p.evaluate((i) => {
  const frame = [...document.querySelectorAll("[data-preview-body]")][i];
  return frame ? [...frame.querySelectorAll("[data-forge-id]")].map((e) => e.getAttribute("data-forge-id")) : [];
}, frameIndex);

const kidsOfParent = (parentId) => p.evaluate((pid) => {
  const el = [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === pid);
  if (!el) return null;
  return [...el.children].filter((c) => c.matches?.("[data-forge-id]")).map((c) => ({
    id: c.getAttribute("data-forge-id"), text: (c.innerText || "").trim().slice(0, 24),
  }));
}, parentId);

const undo = async () => {
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await p.keyboard.down("Control"); await p.keyboard.press("KeyZ"); await p.keyboard.up("Control");
  await sl(800);
};

const drag = (sourceId, targetId, y, frameIndex = null) => p.evaluate(async ({ sourceId, targetId, y, frameIndex }) => {
  const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id) || null;
  const source = byId(sourceId);
  const target = targetId ? byId(targetId) : [...document.querySelectorAll("[data-preview-body]")][frameIndex];
  if (!source || !target) return { error: "missing", sourceId, targetId, frameIndex };
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  fire(source, "dragstart");
  await new Promise((r) => setTimeout(r, 80));
  const r = target.getBoundingClientRect();
  const cy = y ?? r.top + r.height / 2;
  for (let i = 0; i < 12; i++) { fire(target, "dragover", { clientX: r.left + r.width / 2, clientY: cy }); await new Promise((res) => requestAnimationFrame(() => res())); }
  fire(target, "drop", { clientX: r.left + r.width / 2, clientY: cy });
  fire(source, "dragend");
  await new Promise((res) => setTimeout(res, 600));
  const toast = (document.body.innerText.match(/(Swapped|Moved|Copied|Grouped|Ungrouped)[^\n]{0,60}/) || [""])[0];
  return { toast };
}, { sourceId, targetId, y, frameIndex });

const pick = await p.evaluate(() => {
  const all = [...document.querySelectorAll("[data-forge-id]")];
  const kidsOf = (el) => [...el.children].filter((c) => c.matches?.("[data-forge-id]"));
  for (const parent of all) {
    const kids = kidsOf(parent).filter((c) => !kidsOf(c).length && c.getAttribute("data-forge-type") === "Text" && (c.innerText || "").trim().length > 2);
    if (kids.length < 3) continue;
    const rects = kids.map((c) => c.getBoundingClientRect());
    if (!rects.every((r) => r.width > 40 && r.top > 120 && r.height > 10)) continue;
    const info = kids.map((c) => {
      const r = c.getBoundingClientRect();
      return { id: c.getAttribute("data-forge-id"), text: (c.innerText || "").trim().slice(0, 24), x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top };
    });
    return { parent: parent.getAttribute("data-forge-id"), a: info[0], b: info[1], target: info[info.length - 1] };
  }
  return null;
});
if (!pick) { console.log("NO PAIR"); await b.close(); process.exit(1); }
report.pick = pick;

const selectTwo = async () => {
  await p.mouse.click(pick.a.x, pick.a.y);
  await sl(350);
  await p.keyboard.down("Shift");
  await p.mouse.click(pick.b.x, pick.b.y);
  await p.keyboard.up("Shift");
  await sl(500);
};

report.copyMode = await clickMode("Copy");
await selectTwo();
report.copy = { before: await kidsOfParent(pick.parent) };
await p.screenshot({ path: `/downloads/${prefix}-1-copy-selected.png` });
report.copy.drag = await drag(pick.a.id, pick.target.id, pick.target.top + 3);
await sl(400);
report.copy.after = await kidsOfParent(pick.parent);
const cb = report.copy.before.map((k) => k.id), ca = report.copy.after.map((k) => k.id);
report.copy.added = ca.filter((id) => !cb.includes(id));
report.copy.originalsKept = cb.every((id) => ca.includes(id));
report.copy.countDelta = ca.length - cb.length;
report.copy.copiesAdjacent =
  report.copy.added.length === 2 && Math.abs(ca.indexOf(report.copy.added[0]) - ca.indexOf(report.copy.added[1])) === 1;
report.copy.copiesInOrder =
  report.copy.added.length === 2 &&
  report.copy.after[ca.indexOf(report.copy.added[0])].text === report.pick.a.text &&
  report.copy.after[ca.indexOf(report.copy.added[1])].text === report.pick.b.text;
await p.screenshot({ path: `/downloads/${prefix}-2-copied.png` });
await undo();
report.copy.afterUndo = (await kidsOfParent(pick.parent)).map((k) => k.id);
report.copy.undoRestores = JSON.stringify(report.copy.afterUndo) === JSON.stringify(cb);
await p.screenshot({ path: `/downloads/${prefix}-3-copy-undo.png` });

report.moveMode = await clickMode("Move");
report.newProject = await p.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find((x) => (x.textContent || "").trim().includes("New project"));
  if (!btn) return "no button";
  btn.click();
  return "clicked";
});
await sl(1500);
report.framesAfterNew = await frames();
await selectTwo();
report.move = { before: await kidsOfParent(pick.parent) };
report.move.framesBefore = await frames();
await p.screenshot({ path: `/downloads/${prefix}-4-move-selected.png` });
report.move.drag = await drag(pick.a.id, null, null, 1);
await sl(500);
report.move.sourceAfter = await kidsOfParent(pick.parent);
report.move.framesAfter = await frames();
const mb = report.move.before.map((k) => k.id), ma = report.move.sourceAfter.map((k) => k.id);
report.move.sourceLostExactly = JSON.stringify(ma) === JSON.stringify(mb.filter((id) => id !== pick.a.id && id !== pick.b.id));
report.move.targetGained = report.move.framesAfter[1].order.filter((id) => id === pick.a.id || id === pick.b.id);
report.move.targetOrder = report.move.targetGained[0] === pick.a.id && report.move.targetGained[1] === pick.b.id;
report.move.noDuplicates =
  report.move.framesAfter.every((f) => new Set(f.order).size === f.order.length) &&
  report.move.framesAfter[0].order.includes(pick.a.id) === false;
await p.screenshot({ path: `/downloads/${prefix}-5-moved-across.png` });
await undo();
report.move.sourceAfterUndo = (await kidsOfParent(pick.parent)).map((k) => k.id);
report.move.framesAfterUndo = await frames();
report.move.undoRestoresSource = JSON.stringify(report.move.sourceAfterUndo) === JSON.stringify(mb);
report.move.undoClearsTarget = !report.move.framesAfterUndo[1].order.includes(pick.a.id);
await p.screenshot({ path: `/downloads/${prefix}-6-move-undo.png` });

// ---- 3. Move across projects, onto a block rather than the frame: it lands where it was dropped ----
report.before3 = await kidsOfParent(pick.parent);
await selectTwo();
const targetText = await p.evaluate(() => {
  const frames = [...document.querySelectorAll("[data-preview-body]")];
  const frame = frames[1];
  if (!frame) return null;
  const texts = [...frame.querySelectorAll('[data-forge-type="Text"]')].filter((e) => (e.innerText || "").trim().length > 2);
  const el = texts[texts.length - 1];
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { id: el.getAttribute("data-forge-id"), text: (el.innerText || "").trim().slice(0, 24), x: r.left + r.width / 2, y: r.top + 2 };
});
report.target3 = targetText;
report.orderBefore3 = await frameOrder(1);
report.move3 = await drag(pick.a.id, targetText?.id ?? null, targetText?.y ?? null, 1);
await sl(400);
report.orderAfter3 = await frameOrder(1);
const o3 = report.orderAfter3;
const ia = o3.indexOf(pick.a.id), ib = o3.indexOf(pick.b.id), it = targetText ? o3.indexOf(targetText.id) : -1;
report.move3Result = { ia, ib, it, adjacent: ib === ia + 1, inOrder: ia >= 0 && ib === ia + 1, justBeforeTarget: ib === it - 1 };
await p.screenshot({ path: `/downloads/${prefix}-7-moved-onto-block.png` });
await undo();
report.orderAfterUndo3 = await frameOrder(1);
report.move3Undo = JSON.stringify(report.orderAfterUndo3) === JSON.stringify(report.orderBefore3);

console.log(JSON.stringify(report, null, 1));
await b.close();
