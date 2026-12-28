/** A swap whose report has something missing: a block that links to a screen the other project lacks. */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "https://sdex-studio.vercel.app";
const prefix = process.argv[3] || "swapmissing";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);

// A clickable block in the first preview: a nav item that points at a screen.
const src = await p.evaluate(() => {
  const frames = [...document.querySelectorAll("[data-preview-body]")];
  const cands = [...frames[0].querySelectorAll('[data-forge-id]')]
    .filter((e) => !e.querySelector("[data-forge-id]"))
    .map((e) => { const r = e.getBoundingClientRect(); return { id: e.getAttribute("data-forge-id"), text: (e.innerText || "").trim().slice(0, 20), y: r.top, h: r.height }; })
    .filter((e) => e.y > 120 && e.h > 8 && e.text);
  return cands[2] ?? cands[0] ?? null;
});
const dst = await p.evaluate(() => {
  const frames = [...document.querySelectorAll("[data-preview-body]")];
  const cands = [...frames[1].querySelectorAll('[data-forge-id]')]
    .filter((e) => !e.querySelector("[data-forge-id]"))
    .map((e) => { const r = e.getBoundingClientRect(); return { id: e.getAttribute("data-forge-id"), text: (e.innerText || "").trim().slice(0, 20), y: r.top, h: r.height }; })
    .filter((e) => e.y > 120 && e.h > 8 && e.text);
  return cands[2] ?? cands[0] ?? null;
});
if (!src || !dst) { console.log(JSON.stringify({ error: "no pair" })); await b.close(); process.exit(1); }

await p.evaluate(async ({ srcId, dstId }) => {
  const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id);
  const s = byId(srcId), t = byId(dstId);
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  fire(s, "dragstart");
  await new Promise((r) => setTimeout(r, 100));
  const r = t.getBoundingClientRect();
  for (let i = 0; i < 10; i++) { fire(t, "dragover", { clientX: r.left + r.width / 2, clientY: r.top + Math.min(r.height / 2, 20) }); await new Promise((res) => requestAnimationFrame(() => res())); }
  fire(t, "drop", { clientX: r.left + r.width / 2, clientY: r.top + Math.min(r.height / 2, 20) });
  fire(s, "dragend");
  await new Promise((res) => setTimeout(res, 800));
}, { srcId: src.id, dstId: dst.id });
await sl(600);

const out = await p.evaluate(() => {
  const d = document.querySelector('[data-testid="migration-report"]');
  if (!d) return { dialog: null };
  const txt = (sel) => (d.querySelector(sel)?.innerText || "").replace(/\s+/g, " ").trim();
  return {
    subtitle: txt("header p"),
    missing: txt('[data-testid="mr-missing"]'),
    sides: [...d.querySelectorAll("section")].map((s) => (s.innerText || "").replace(/\s+/g, " ").trim().slice(0, 400)),
  };
});
out.pair = { source: src.text, target: dst.text };
await p.screenshot({ path: `/downloads/${prefix}-1-report.png` });
console.log(JSON.stringify(out, null, 1));
await b.close();
