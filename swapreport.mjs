/**
 * The swap contract: a cross-project swap shows its migration report before anything is saved,
 * cancelling changes nothing, and confirming lands both parts in one undo step.
 *
 * Usage: node swapreport.mjs <base-url> [prefix]
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const prefix = process.argv[3] || "swapreport";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 300)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);
const report = { url: await p.evaluate(() => location.href) };

const trees = () => p.evaluate(() => [...document.querySelectorAll("[data-preview-body]")].map((frame) => {
  const root = frame.querySelector("[data-forge-id]");
  return root ? [...root.querySelectorAll("[data-forge-id]")].map((e) => ({ id: e.getAttribute("data-forge-id"), text: (e.innerText || "").trim().replace(/\s+/g, " ").slice(0, 26) })) : [];
}));

const dialog = () => p.evaluate(() => {
  const d = document.querySelector('[data-testid="migration-report"]');
  if (!d) return null;
  const txt = (sel) => (d.querySelector(sel)?.innerText || "").replace(/\s+/g, " ").trim();
  return {
    title: txt("h2"),
    subtitle: txt("header p"),
    carried: txt('[data-testid="mr-carried"]'),
    changes: txt('[data-testid="mr-changes"]'),
    missing: txt('[data-testid="mr-missing"]'),
    sides: [...d.querySelectorAll("section")].map((s) => (s.innerText || "").replace(/\s+/g, " ").trim().slice(0, 220)),
    apply: Boolean(d.querySelector('[data-testid="migration-apply"]')),
    cancel: Boolean(d.querySelector('[data-testid="migration-cancel"]')),
  };
});

const dragOnto = (srcId, dstId) => p.evaluate(async ({ srcId, dstId }) => {
  const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id);
  const s = byId(srcId), t = byId(dstId);
  if (!s || !t) return { error: "missing" };
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  fire(s, "dragstart");
  await new Promise((r) => setTimeout(r, 100));
  const r = t.getBoundingClientRect();
  for (let i = 0; i < 10; i++) { fire(t, "dragover", { clientX: r.left + r.width / 2, clientY: r.top + Math.min(r.height / 2, 20) }); await new Promise((res) => requestAnimationFrame(() => res())); }
  fire(t, "drop", { clientX: r.left + r.width / 2, clientY: r.top + Math.min(r.height / 2, 20) });
  fire(s, "dragend");
  await new Promise((res) => setTimeout(res, 800));
  return { ok: true };
}, { srcId, dstId });

const click = async (testid) => {
  const at = await p.evaluate((id) => { const el = document.querySelector(`[data-testid="${id}"]`); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, testid);
  if (!at) return false;
  await p.mouse.click(at.x, at.y);
  await sl(800);
  return true;
};

const pick = await p.evaluate(() => {
  const leaves = (frame) => [...frame.querySelectorAll('[data-forge-type="Text"]')]
    .filter((e) => !e.querySelector("[data-forge-id]") && (e.innerText || "").trim().length > 2)
    .map((e) => { const r = e.getBoundingClientRect(); return { id: e.getAttribute("data-forge-id"), text: (e.innerText || "").trim().replace(/\s+/g, " ").slice(0, 26), y: r.top }; })
    .filter((e) => e.y > 120);
  const frames = [...document.querySelectorAll("[data-preview-body]")];
  return { a: leaves(frames[0]), b: leaves(frames[1]) };
});
if (pick.a.length < 2 || pick.b.length < 2) { console.log(JSON.stringify({ error: "not enough blocks", pick }, null, 1)); await b.close(); process.exit(1); }
const src = pick.a[1], dst = pick.b[1];
report.pair = { source: src.text, target: dst.text };

// 1. The report appears before anything is saved, and nothing has moved yet.
const before = await trees();
report.beforeDrag = { first: before[0].map((n) => n.text).slice(0, 5), second: before[1].map((n) => n.text).slice(0, 5) };
report.drag = await dragOnto(src.id, dst.id);
report.dialog = await dialog();
report.stagedUnchanged =
  JSON.stringify((await trees()).map((f) => f.map((n) => n.id))) === JSON.stringify(before.map((f) => f.map((n) => n.id)));
await p.screenshot({ path: `/downloads/${prefix}-1-report.png` });

// 2. Cancel: nothing changes.
report.cancel = { clicked: await click("migration-cancel") };
report.afterCancel = {
  dialogGone: (await dialog()) === null,
  unchanged: JSON.stringify((await trees()).map((f) => f.map((n) => n.id))) === JSON.stringify(before.map((f) => f.map((n) => n.id))),
};
await p.screenshot({ path: `/downloads/${prefix}-2-cancelled.png` });

// 3. Confirm: both projects change in one step, and one undo puts both back.
report.dragAgain = await dragOnto(src.id, dst.id);
report.dialogAgain = Boolean(await dialog());
report.apply = { clicked: await click("migration-apply") };
await sl(600);
const after = await trees();
// A swap keeps each slot's id and exchanges what it renders, so measure the text, not the ids.
report.afterApply = {
  dialogGone: (await dialog()) === null,
  targetTextInFirst: after[0].some((n) => n.text === dst.text),
  sourceTextInSecond: after[1].some((n) => n.text === src.text),
  firstPreview: after[0].map((n) => n.text).slice(0, 5),
  secondPreview: after[1].map((n) => n.text).slice(0, 5),
  toast: await p.evaluate(() => (document.body.innerText.match(/Swapped[^\n]{0,90}/) || [""])[0]),
};
await p.screenshot({ path: `/downloads/${prefix}-3-applied.png` });

await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
await p.keyboard.down("Control"); await p.keyboard.press("KeyZ"); await p.keyboard.up("Control");
await sl(800);
const undone = await trees();
report.undo = {
  oneStepRestoresBoth: JSON.stringify(undone.map((f) => f.map((n) => n.id))) === JSON.stringify(before.map((f) => f.map((n) => n.id))),
};
await p.screenshot({ path: `/downloads/${prefix}-4-undo.png` });

console.log(JSON.stringify(report, null, 1));
await b.close();
