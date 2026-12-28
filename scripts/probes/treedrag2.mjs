/** A tree row dragged out of the panel onto the other project's preview. */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 200)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);
const click = async (label) => {
  const at = await p.evaluate((want) => {
    const btn = [...document.querySelectorAll("button")].find((x) => (x.textContent || "").trim().toLowerCase() === want.toLowerCase());
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, label);
  if (at) await p.mouse.click(at.x, at.y);
  await sl(400);
};
await click("layers");
await click("Move");
const rows = () => p.evaluate(() => [...document.querySelectorAll("[data-layer-id]")].map((e) => {
  const r = e.getBoundingClientRect();
  return { id: e.getAttribute("data-layer-id"), name: (e.children[2]?.textContent || "").trim(), x: r.left + r.width / 2, y: r.top + r.height / 2 };
}));
const order = (i) => p.evaluate((idx) => {
  const f = [...document.querySelectorAll("[data-preview-body]")][idx];
  return f ? [...f.querySelectorAll("[data-forge-id]")].map((e) => e.getAttribute("data-forge-id")) : [];
}, i);
let list = await rows();
const a = list.find((r) => r.name === "Chats") || list[1];
const bb = list.find((r) => r.name === "Projects") || list[2];
await p.mouse.click(a.x, a.y); await sl(250);
await p.keyboard.down("Shift"); await p.mouse.click(bb.x, bb.y); await p.keyboard.up("Shift"); await sl(400);
const before = { source: await order(0), target: await order(1) };
const res = await p.evaluate(async ({ sourceId }) => {
  const src = document.querySelector(`[data-layer-id="${sourceId}"]`);
  const frame = [...document.querySelectorAll("[data-preview-body]")][1];
  if (!src || !frame) return { error: "missing" };
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  const handle = src.children[1] || src;
  const hr = handle.getBoundingClientRect(), fr = frame.getBoundingClientRect();
  fire(handle, "dragstart", { clientX: hr.left + 4, clientY: hr.top + 4 });
  await new Promise((r) => setTimeout(r, 120));
  for (let i = 0; i < 10; i++) {
    fire(frame, "dragenter", { clientX: fr.left + fr.width / 2, clientY: fr.top + fr.height / 2 });
    fire(frame, "dragover", { clientX: fr.left + fr.width / 2, clientY: fr.top + fr.height / 2 });
    await new Promise((r) => setTimeout(r, 40));
  }
  fire(frame, "drop", { clientX: fr.left + fr.width / 2, clientY: fr.top + fr.height / 2 });
  fire(handle, "dragend", { clientX: fr.left + fr.width / 2, clientY: fr.top + fr.height / 2 });
  await new Promise((r) => setTimeout(r, 700));
  return { toast: (document.body.innerText.match(/(Moved|Copied|Swapped)[^\n]{0,60}/) || [""])[0] };
}, { sourceId: a.id });
await sl(400);
const after = { source: await order(0), target: await order(1) };
const lost = before.source.filter((id) => !after.source.includes(id));
await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
await p.keyboard.down("Control"); await p.keyboard.press("KeyZ"); await p.keyboard.up("Control");
await sl(800);
const undo = { source: await order(0), target: await order(1) };
console.log(JSON.stringify({
  rows: [a.name, bb.name], res,
  lost, gained: lost.filter((id) => after.target.includes(id)).length,
  inOrder: lost.length === 2 && after.target.indexOf(lost[1]) === after.target.indexOf(lost[0]) + 1,
  sourceShrunkBy: before.source.length - after.source.length,
  targetGrewBy: after.target.length - before.target.length,
  undoRestores: JSON.stringify(undo.source) === JSON.stringify(before.source) && JSON.stringify(undo.target) === JSON.stringify(before.target),
}, null, 1));
await b.close();
