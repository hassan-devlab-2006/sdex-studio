/**
 * The flows that read the selection but are not a click on a block: delete and put back, a property
 * edited from the panel, and the save that follows. Each one goes through the selection store now,
 * so this checks the store is not only wired to the highlight.
 *
 * Usage: node selcheck2.mjs [base-url] [prefix]
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const prefix = process.argv[3] || "sel2";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 300)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);
const report = {};

const heading = await p.evaluate(() => {
  const el = [...document.querySelectorAll('[data-forge-id]')].find((e) => {
    const r = e.getBoundingClientRect();
    return e.getAttribute("data-forge-type") === "Heading" && r.width > 120 && r.height > 16 && r.top > 80 && r.bottom < 900;
  });
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { id: el.getAttribute("data-forge-id"), text: (el.innerText || "").trim(), x: r.left + Math.min(40, r.width / 2), y: r.top + r.height / 2 };
});
report.heading = heading;

// 1. Select it, then delete it: the dashed slot that puts it back appears, and puts it back.
await p.mouse.click(heading.x, heading.y);
await sl(400);
report.selectedAfterClick = await p.evaluate((id) => document.querySelector(`[data-forge-id="${id}"]`)?.getAttribute("data-selected") === "true", heading.id);
// The strip's More is the remove that keeps a slot to put the block back.
const moreAt = await p.evaluate(() => {
  const bar = document.querySelector('[data-testid="selection-action-bar"]');
  const btn = bar && [...bar.querySelectorAll("button")].find((x) => /more/i.test(x.getAttribute("aria-label") || ""));
  if (!btn) return null;
  const r = btn.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
});
report.moreFound = Boolean(moreAt);
if (moreAt) { await p.mouse.click(moreAt.x, moreAt.y); await sl(900); }
report.goneAfterDelete = await p.evaluate((id) => !document.querySelector(`[data-forge-id="${id}"]`), heading.id);
report.ghostVisible = await p.evaluate(() => Boolean(document.querySelector('[data-testid="add-back"]')));
await p.screenshot({ path: `/downloads/${prefix}-1-ghost.png`, clip: { x: 240, y: 60, width: 1200, height: 620 } });
const back = await p.evaluate(() => {
  const el = document.querySelector('[data-testid="add-back"]');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
});
if (back) { await p.mouse.click(back.x, back.y); await sl(800); }
report.backAfterAddBack = await p.evaluate((id) => Boolean(document.querySelector(`[data-forge-id="${id}"]`)), heading.id);

// 2. A property edited from the panel: width on the block, then undo.
await p.mouse.click(heading.x, heading.y);
await sl(500);
// 2a. The text itself, edited from the panel: this goes through the same multi-block write path.
const textField = await p.evaluate(() => {
  const input = [...document.querySelectorAll('aside[aria-label="Properties"] input[aria-label="Text"]')].find((i) => i.offsetParent);
  if (!input) return null;
  const r = input.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, value: input.value };
});
report.textField = textField;
const canvasText = (id) => p.evaluate((nodeId) => (document.querySelector(`[data-forge-id="${nodeId}"]`)?.innerText || "").trim(), id);
if (textField) {
  report.textBefore = await canvasText(heading.id);
  await p.mouse.click(textField.x, textField.y);
  await p.keyboard.down("Control"); await p.keyboard.press("KeyA"); await p.keyboard.up("Control");
  await p.keyboard.type("Good evening, Alex");
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await sl(900);
  report.textAfterType = await canvasText(heading.id);
  await p.keyboard.down("Control"); await p.keyboard.press("KeyZ"); await p.keyboard.up("Control");
  await sl(900);
  report.textAfterUndo = await canvasText(heading.id);
}

// 2b. Duplicate from the strip: the copy becomes the selection, so the panel follows it.
const dupAt = await p.evaluate(() => {
  const bar = document.querySelector('[data-testid="selection-action-bar"]');
  const btn = bar && [...bar.querySelectorAll("button")].find((x) => /duplicate/i.test(x.getAttribute("aria-label") || ""));
  if (!btn) return null;
  const r = btn.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
});
if (dupAt) { await p.mouse.click(dupAt.x, dupAt.y); await sl(900); }
report.afterDuplicate = await p.evaluate((id) => ({
  selected: [...document.querySelectorAll('[data-selected="true"]')].map((e) => e.getAttribute("data-forge-id")),
  original: id,
}), heading.id);
await p.screenshot({ path: `/downloads/${prefix}-2-panel.png`, clip: { x: 1500, y: 60, width: 420, height: 700 } });

// 3. Escape clears the selection and the strip goes with it.
await p.keyboard.press("Escape");
await sl(600);
report.selectedAfterEscape = await p.evaluate(() => document.querySelectorAll('[data-selected="true"]').length);
report.barAfterEscape = await p.evaluate(() => Boolean(document.querySelector('[data-testid="selection-action-bar"]')));

console.log(JSON.stringify(report, null, 1));
await b.close();
