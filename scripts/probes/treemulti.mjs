/**
 * The layer tree selects the way the canvas does: one click selects, shift or ctrl/cmd adds and
 * removes, the panel shows the multi-selection, and merge and ungroup work from the tree.
 *
 * Usage: node treemulti.mjs [prefix]
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const prefix = process.argv[2] || "tree";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 300)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, "http://localhost:3100"))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);

const report = {};
const state = () => p.evaluate(() => ({
  canvas: [...document.querySelectorAll('[data-selected="true"]')].map((e) => e.getAttribute("data-forge-id")),
  tree: [...document.querySelectorAll("[data-layer-id]")].filter((e) => e.getAttribute("aria-selected") === "true").map((e) => e.getAttribute("data-layer-id")),
  bar: (() => {
    const bar = document.querySelector('[data-testid="selection-action-bar"]');
    return bar ? [...bar.querySelectorAll("button")].map((x) => x.getAttribute("aria-label")).filter(Boolean) : null;
  })(),
  panel: (() => {
    const aside = document.querySelector('aside[aria-label="Properties"]') || [...document.querySelectorAll("aside")].pop();
    return aside ? (aside.textContent || "").replace(/\s+/g, " ").slice(0, 60) : null;
  })(),
}));

// The layer tab.
const tabAt = await p.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find((x) => (x.textContent || "").trim().toLowerCase() === "layers");
  if (!btn) return null;
  const r = btn.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
});
if (!tabAt) { console.log("NO LAYERS TAB"); await b.close(); process.exit(1); }
await p.mouse.click(tabAt.x, tabAt.y);
await sl(700);

/** Rows currently drawn, with their level and the id they carry. */
const rows = () => p.evaluate(() => [...document.querySelectorAll('[role="treeitem"]')].map((row) => {
  const hit = row.querySelector("[data-layer-id]");
  const r = row.getBoundingClientRect();
  return {
    id: hit ? hit.getAttribute("data-layer-id") : null,
    level: Number(row.getAttribute("aria-level") || 0),
    text: (row.textContent || "").replace(/\s+/g, " ").trim().slice(0, 24),
    x: r.left + Math.min(90, r.width / 2),
    y: r.top + r.height / 2,
  };
}).filter((r) => r.id));

const all = await rows();
report.rowCount = all.length;
report.rowsSample = all.slice(0, 8).map((r) => `${r.level}:${r.text}`);
// Two rows at the same level, so they can be grouped (same container).
const level = all.find((r, i) => all[i + 1] && all[i + 1].level === r.level && r.level >= 2)?.level ?? 2;
const pair = all.filter((r) => r.level === level).slice(0, 2);
report.pair = pair.map((r) => ({ id: r.id, text: r.text, level: r.level }));
if (pair.length < 2) { console.log("NO PAIR IN TREE"); await b.close(); process.exit(1); }

await p.mouse.click(pair[0].x, pair[0].y);
await sl(500);
report.afterOneClick = await state();
await p.screenshot({ path: `/downloads/${prefix}-1-one.png` });

await p.keyboard.down("Shift");
await p.mouse.click(pair[1].x, pair[1].y);
await p.keyboard.up("Shift");
await sl(600);
report.afterShiftClick = await state();
await p.screenshot({ path: `/downloads/${prefix}-2-shift.png` });

// Shift again on the same row takes it back out.
await p.keyboard.down("Shift");
await p.mouse.click(pair[1].x, pair[1].y);
await p.keyboard.up("Shift");
await sl(500);
report.afterShiftToggleOff = await state();

// Ctrl/cmd does the same as shift.
await p.keyboard.down("Control");
await p.mouse.click(pair[1].x, pair[1].y);
await p.keyboard.up("Control");
await sl(600);
report.afterCtrlClick = await state();
await p.keyboard.down("Control");
await p.mouse.click(pair[1].x, pair[1].y);
await p.keyboard.up("Control");
await sl(500);
report.afterCtrlToggleOff = await state();
await p.keyboard.down("Meta");
await p.mouse.click(pair[1].x, pair[1].y);
await p.keyboard.up("Meta");
await sl(600);
report.afterMetaClick = await state();

// Merge from the tree selection.
const clickBar = async (label) => {
  const at = await p.evaluate((l) => {
    const el = document.querySelector(`[data-testid="selection-action-bar"] button[aria-label="${l}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, label);
  if (!at) return false;
  await p.mouse.click(at.x, at.y);
  return true;
};
report.groupClicked = await clickBar("Group");
await sl(900);
report.afterGroup = await state();
report.treeAfterGroup = (await rows()).slice(0, 12).map((r) => `${r.level}:${r.text}`);
await p.screenshot({ path: `/downloads/${prefix}-3-grouped.png` });

// The group row, selected from the tree, offers ungroup.
const groupRow = (await rows()).find((r) => /group/i.test(r.text) && r.level === level);
report.groupRow = groupRow ? { id: groupRow.id, level: groupRow.level, text: groupRow.text } : null;
if (groupRow) { await p.mouse.click(groupRow.x, groupRow.y); await sl(600); }
report.afterSelectGroupInTree = await state();
report.ungroupClicked = await clickBar("Ungroup");
await sl(900);
report.afterUngroup = await state();
report.treeAfterUngroup = (await rows()).slice(0, 12).map((r) => `${r.level}:${r.text}`);
await p.screenshot({ path: `/downloads/${prefix}-4-ungrouped.png` });

// The other direction: a click on the canvas lights the same row in the tree. Pick a block low
// enough on the canvas that the floating selection bar cannot be over the point being clicked.
const canvasTarget = await p.evaluate(() => {
  const pane = document.querySelector("[data-preview-body]");
  const paneTop = pane ? pane.getBoundingClientRect().top : 0;
  const candidates = [...document.querySelectorAll("[data-forge-id]")].filter((el) => {
    const r = el.getBoundingClientRect();
    return r.top > paneTop + 80 && r.height >= 24 && r.width >= 60 && r.left > 360;
  });
  const el = candidates[0];
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { id: el.getAttribute("data-forge-id"), x: r.left + Math.min(30, r.width / 2), y: r.top + r.height / 2 };
});
if (canvasTarget) { await p.mouse.click(canvasTarget.x, canvasTarget.y); await sl(800); }
report.canvasTarget = canvasTarget;
report.afterCanvasClick = await state();

// And a multi-selection made on the canvas, with each modifier, shows up in the tree.
const second = await p.evaluate((first) => {
  const pane = document.querySelector("[data-preview-body]");
  const paneTop = pane ? pane.getBoundingClientRect().top : 0;
  // Only rows the tree has actually drawn, so the check can see both of them afterwards.
  const drawn = [...document.querySelectorAll("[data-layer-id]")].map((e) => e.getAttribute("data-layer-id"));
  for (const id of drawn) {
    if (id === first) continue;
    const el = document.querySelector(`[data-forge-id="${id}"]`);
    if (!el) continue;
    const r = el.getBoundingClientRect();
    if (r.top > paneTop + 120 && r.height >= 24 && r.width >= 60 && r.left > 360) {
      return { id, x: r.left + Math.min(30, r.width / 2), y: r.top + r.height / 2 };
    }
  }
  return null;
}, canvasTarget ? canvasTarget.id : "");
if (second) {
  await p.keyboard.down("Shift");
  await p.mouse.click(second.x, second.y);
  await p.keyboard.up("Shift");
  await sl(700);
}
report.canvasShift = { target: second, state: await state() };
// The layer list is virtualised, so a row that is off the bottom is not in the DOM at all. Scroll
// it into view before reading whether it is marked selected.
await p.evaluate(() => {
  const tree = document.querySelector('[role="tree"]');
  const scroller = tree?.parentElement;
  if (scroller) scroller.scrollTop = scroller.scrollHeight;
});
await sl(600);
report.canvasShiftAfterScroll = await state();
if (second) {
  await p.keyboard.down("Control");
  await p.mouse.click(second.x, second.y);
  await p.keyboard.up("Control");
  await sl(600);
}
report.canvasCtrlToggleOff = await state();
await p.screenshot({ path: `/downloads/${prefix}-5-canvas-to-tree.png` });

console.log(JSON.stringify(report, null, 1));
await b.close();
