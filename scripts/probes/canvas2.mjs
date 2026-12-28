/** Caption rows, the project menu, the drop target reading, and each gesture's toast. */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const prefix = process.argv[3] || "c2";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 200)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);
const out = {};

const captions = () => p.evaluate(() => [...document.querySelectorAll("[data-caption]")].map((c) => ({
  id: c.getAttribute("data-caption"),
  text: (c.innerText || "").replace(/\s+/g, " ").trim(),
  items: [...c.children].length,
})));
out.captions = await captions();
out.markerColors = await p.evaluate(() => [...document.querySelectorAll("[data-caption]")].map((c) => {
  const dot = c.querySelector("span[aria-hidden]");
  return dot ? getComputedStyle(dot).backgroundColor : null;
}));

// The project menu on the preview that is not being edited.
const inactiveMenu = await p.evaluate(() => {
  const caps = [...document.querySelectorAll("[data-caption]")];
  const target = caps[caps.length - 1];
  const btn = target?.querySelector('[data-testid^="project-menu-"]');
  if (!btn) return null;
  const r = btn.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, id: btn.getAttribute("data-testid") };
});
out.inactiveMenu = inactiveMenu;
if (inactiveMenu) {
  await p.mouse.click(inactiveMenu.x, inactiveMenu.y);
  await sl(400);
  out.menuItems = await p.evaluate(() => [...document.querySelectorAll("button")].map((x) => (x.textContent || "").trim()).filter((t) => ["Rename project", "Duplicate", "Move to Trash"].includes(t)));
  await p.screenshot({ path: `/downloads/${prefix}-1-menu.png` });
  await p.keyboard.press("Escape");
  await p.mouse.click(900, 14);
  await sl(250);
  await p.mouse.click(900, 14);
  await sl(250);
  out.menuClosed = await p.evaluate(() => !document.body.innerText.includes("Rename project"));
}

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

const pickPair = () => p.evaluate(() => {
  const frames = [...document.querySelectorAll("[data-preview-body]")];
  const kidsOf = (el) => [...el.children].filter((c) => c.matches?.("[data-forge-id]"));
  for (const parent of [...frames[0].querySelectorAll("[data-forge-id]")]) {
    const kids = kidsOf(parent).filter((c) => !kidsOf(c).length && c.getAttribute("data-forge-type") === "Text" && (c.innerText || "").trim().length > 2);
    if (kids.length < 2) continue;
    const a = kids[0], bb = kids[1];
    const ra = a.getBoundingClientRect(), rb = bb.getBoundingClientRect();
    if (ra.top < 140 || rb.top < 140) continue;
    return { a: { id: a.getAttribute("data-forge-id"), x: ra.left + ra.width / 2, y: ra.top + ra.height / 2 }, b: { id: bb.getAttribute("data-forge-id"), x: rb.left + rb.width / 2, y: rb.top + rb.height / 2 } };
  }
  return null;
});

// A drag held over the other preview: the shot is taken before the drop.
const holdDrag = (sourceId, frameIndex) => p.evaluate(async ({ sourceId, frameIndex }) => {
  const src = [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === sourceId);
  const frame = [...document.querySelectorAll("[data-preview-body]")][frameIndex];
  if (!src || !frame) return { error: "missing" };
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  fire(src, "dragstart");
  await new Promise((r) => setTimeout(r, 100));
  const r = frame.getBoundingClientRect();
  for (let i = 0; i < 10; i++) { fire(frame, "dragover", { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }); await new Promise((res) => requestAnimationFrame(() => res())); }
  window.__dt = dt; window.__src = src; window.__frame = frame;
  return { holding: true };
}, { sourceId, frameIndex });

const finishDrag = () => p.evaluate(async () => {
  const frame = window.__frame, src = window.__src, dt = window.__dt;
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  const r = frame.getBoundingClientRect();
  fire(frame, "drop", { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
  fire(src, "dragend");
  await new Promise((res) => setTimeout(res, 700));
  return { toast: (document.body.innerText.match(/(Swapped|Moved|Copied)[^\n]{0,60}/) || [""])[0] };
});

const undo = async () => {
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await p.keyboard.down("Control"); await p.keyboard.press("KeyZ"); await p.keyboard.up("Control");
  await sl(800);
};

const pair = await pickPair();
out.pair = pair;
if (pair) {
  await p.mouse.click(pair.a.x, pair.a.y);
  await sl(350);
  await clickMode("Move");
  await holdDrag(pair.a.id, 1);
  await sl(400);
  out.midDrag = await p.evaluate(() => ({
    dropHere: document.querySelectorAll('[data-testid="drop-here"]').length,
    hint: document.querySelector('[data-testid="drop-hint"]')?.textContent ?? null,
    accentBorders: [...document.querySelectorAll("[data-preview-body]")].map((f) => getComputedStyle(f).borderTopColor),
  }));
  await p.screenshot({ path: `/downloads/${prefix}-2-middrag.png` });
  out.moveToast = (await finishDrag()).toast;
  await undo();
  await clickMode("Copy");
  await p.mouse.click(pair.a.x, pair.a.y); await sl(300);
  await holdDrag(pair.a.id, 1);
  out.copyToast = (await finishDrag()).toast;
  await undo();
  await clickMode("Swap");
  await p.mouse.click(pair.a.x, pair.a.y); await sl(300);
  const target2 = await p.evaluate(() => {
    const frames = [...document.querySelectorAll("[data-preview-body]")];
    const texts = [...frames[1].querySelectorAll('[data-forge-type="Text"]')].filter((e) => (e.innerText || "").trim().length > 2);
    const el = texts[0];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { id: el.getAttribute("data-forge-id"), x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  if (target2) {
    await p.evaluate(async ({ sourceId, targetId }) => {
      const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id);
      const src = byId(sourceId), dst = byId(targetId);
      const dt = new DataTransfer();
      const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
      fire(src, "dragstart");
      await new Promise((r) => setTimeout(r, 100));
      for (let i = 0; i < 8; i++) { fire(dst, "dragover", { clientX: 0, clientY: 0 }); await new Promise((res) => requestAnimationFrame(() => res())); }
      fire(dst, "drop", { clientX: 0, clientY: 0 });
      fire(src, "dragend");
      await new Promise((res) => setTimeout(res, 700));
    }, { sourceId: pair.a.id, targetId: target2.id });
    out.swapToast = await p.evaluate(() => (document.body.innerText.match(/(Swapped|Moved|Copied)[^\n]{0,60}/) || [""])[0]);
  }
}
await undo();
await p.screenshot({ path: `/downloads/${prefix}-3-final.png` });
console.log(JSON.stringify(out, null, 1));
await b.close();
