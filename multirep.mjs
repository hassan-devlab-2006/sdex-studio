/** A multi-selection dragged across projects: one report for the whole selection, then one undo. */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "https://sdex-studio.vercel.app";
const prefix = process.argv[3] || "multi";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 200)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);
const out = { url: await p.evaluate(() => location.href) };

const state = () => p.evaluate(() => [...document.querySelectorAll("[data-preview-body]")].map((frame) => {
  const cap = frame.closest(".relative.flex.min-h-0.flex-1.flex-col")?.querySelector("[data-caption]");
  const root = frame.querySelector("[data-forge-id]");
  return { project: (cap?.innerText || "").split("\n")[0]?.trim(), editing: /Editing/.test(cap?.innerText || ""), count: root ? root.querySelectorAll("[data-forge-id]").length : 0 };
}));

const leaves = await p.evaluate(() => {
  const frame = document.querySelectorAll("[data-preview-body]")[0];
  const f1 = document.querySelectorAll("[data-preview-body]")[1].getBoundingClientRect();
  return {
    items: [...frame.querySelectorAll('[data-forge-type="Text"]')]
      .filter((e) => !e.querySelector("[data-forge-id]") && (e.innerText || "").trim().length > 2)
      .map((e) => { const r = e.getBoundingClientRect(); return { id: e.getAttribute("data-forge-id"), text: (e.innerText || "").trim().slice(0, 18), x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 16), top: r.top }; })
      .filter((e) => e.top > 120),
    frameBottom: f1.bottom,
  };
});
if (leaves.items.length < 3) { console.log(JSON.stringify({ error: "few leaves", leaves })); await b.close(); process.exit(1); }

// Two blocks, selected with shift, then dragged together.
await p.mouse.click(leaves.items[0].x, leaves.items[0].y);
await sl(400);
await p.keyboard.down("Shift");
await p.mouse.click(leaves.items[1].x, leaves.items[1].y);
await p.keyboard.up("Shift");
await sl(600);
out.selected = await p.evaluate(() => {
  const bar = document.querySelector('[data-testid="selection-bar"]');
  const props = [...document.querySelectorAll("aside")].find((a) => a.getAttribute("aria-label") === "Properties");
  return { bar: (bar?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 80), props: (props?.innerText || "").replace(/\s+/g, " ").slice(0, 80) };
});
out.before = await state();
await p.screenshot({ path: `/downloads/${prefix}-1-selected.png` });

await p.evaluate(async ({ srcId, y }) => {
  const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id);
  const s = byId(srcId);
  const t = [...document.querySelectorAll("[data-preview-body]")][1];
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  fire(s, "dragstart");
  await new Promise((r) => setTimeout(r, 120));
  const r = t.getBoundingClientRect();
  for (let i = 0; i < 10; i++) { fire(t, "dragover", { clientX: r.left + r.width / 2, clientY: y }); await new Promise((res) => requestAnimationFrame(() => res())); }
  fire(t, "drop", { clientX: r.left + r.width / 2, clientY: y });
  fire(s, "dragend");
  await new Promise((res) => setTimeout(res, 900));
}, { srcId: leaves.items[0].id, y: leaves.frameBottom - 8 });

out.dialog = await p.evaluate(() => {
  const d = document.querySelector('[data-testid="migration-report"]');
  if (!d) return null;
  return {
    subtitle: (d.querySelector("header p")?.innerText || "").replace(/\s+/g, " ").trim(),
    button: (d.querySelector('[data-testid="migration-apply"]')?.innerText || "").trim(),
    carried: (d.querySelector('[data-testid="mr-carried"]')?.innerText || "").trim(),
    sides: [...d.querySelectorAll("section")].length,
  };
});
out.stagedCounts = (await state()).map((f) => f.count);
await p.screenshot({ path: `/downloads/${prefix}-2-report.png` });

const at = await p.evaluate(() => { const el = document.querySelector('[data-testid="migration-apply"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
if (at) { await p.mouse.click(at.x, at.y); await sl(900); }
out.after = await state();
out.toast = await p.evaluate(() => (document.body.innerText.match(/(Moved|Copied)[^\n]{0,70}/) || [""])[0]);
await p.screenshot({ path: `/downloads/${prefix}-3-applied.png` });

await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
await p.keyboard.down("Control"); await p.keyboard.press("KeyZ"); await p.keyboard.up("Control");
await sl(900);
out.undo = { state: await state() };
out.undo.restored = JSON.stringify(out.undo.state.map((f) => f.count)) === JSON.stringify(out.before.map((f) => f.count));
await p.screenshot({ path: `/downloads/${prefix}-4-undo.png` });

console.log(JSON.stringify(out, null, 1));
await b.close();
