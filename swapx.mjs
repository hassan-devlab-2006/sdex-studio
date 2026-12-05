import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
await openEditor(p, process.argv[2] || "http://localhost:3100");
await sl(2500);
const pair = await p.evaluate(() => {
  const frames = [...document.querySelectorAll("[data-preview-body]")];
  const kidsOf = (el) => [...el.children].filter((c) => c.matches?.("[data-forge-id]"));
  const srcText = [...frames[0].querySelectorAll('[data-forge-type="Text"]')].filter((e) => (e.innerText || "").trim().length > 2 && e.getBoundingClientRect().top > 140)[0];
  const dstText = [...frames[1].querySelectorAll('[data-forge-type="Text"]')].filter((e) => (e.innerText || "").trim().length > 2)[0];
  const r1 = srcText.getBoundingClientRect(), r2 = dstText.getBoundingClientRect();
  return { src: { id: srcText.getAttribute("data-forge-id"), text: (srcText.innerText||"").trim().slice(0,20), x: r1.left + r1.width / 2, y: r1.top + r1.height / 2 },
           dst: { id: dstText.getAttribute("data-forge-id"), text: (dstText.innerText||"").trim().slice(0,20), x: r2.left + r2.width / 2, y: r2.top + r2.height / 2 } };
});
const texts = () => p.evaluate(() => {
  const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id);
  return null;
});
await p.mouse.click(pair.src.x, pair.src.y);
await sl(400);
const before = await p.evaluate((ids) => ids.map((id) => { const el = [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id); return el ? (el.innerText || "").trim().slice(0, 20) : null; }), [pair.src.id, pair.dst.id]);
const res = await p.evaluate(async ({ srcId, dstId, dy }) => {
  const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id);
  const src = byId(srcId), dst = byId(dstId);
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  const r = dst.getBoundingClientRect();
  fire(src, "dragstart");
  await new Promise((r2) => setTimeout(r2, 120));
  for (let i = 0; i < 10; i++) { fire(dst, "dragover", { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }); await new Promise((res2) => requestAnimationFrame(() => res2())); }
  fire(dst, "drop", { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
  fire(src, "dragend");
  await new Promise((res2) => setTimeout(res2, 800));
  return { toast: (document.body.innerText.match(/(Swapped|Moved|Copied)[^\n]{0,80}/) || [""])[0] };
}, { srcId: pair.src.id, dstId: pair.dst.id });
const after = await p.evaluate((ids) => ids.map((id) => { const el = [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id); return el ? (el.innerText || "").trim().slice(0, 20) : null; }), [pair.src.id, pair.dst.id]);
console.log(JSON.stringify({ pair, before, after, res }, null, 1));
await b.close();
