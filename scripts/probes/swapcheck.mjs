/**
 * Swap mode: dragging one block onto another should exchange the two where they sit. Measured on
 * what the page renders (each slot's text), not on node ids, because a swap keeps the ids and
 * exchanges the contents.
 *
 * Usage: node swapcheck.mjs <base-url> [prefix]
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const prefix = process.argv[3] || "swap";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 300)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);
const report = { url: await p.evaluate(() => location.href) };

// Swap mode is the editor's default; make sure of it either way.
await p.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find((x) => (x.textContent || "").trim() === "Swap");
  btn?.click();
});
await sl(300);
report.mode = await p.evaluate(() => [...document.querySelectorAll("button")].filter((x) => ["Swap", "Copy", "Move"].includes((x.textContent || "").trim())).map((x) => `${(x.textContent || "").trim()}:${x.getAttribute("aria-pressed")}`));

/** The slots of one parent, in order, with what each one currently renders. */
const slots = (parentId) => p.evaluate((pid) => {
  const parent = [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === pid);
  if (!parent) return null;
  return [...parent.children].filter((c) => c.matches?.("[data-forge-id]")).map((c) => ({
    id: c.getAttribute("data-forge-id"),
    type: c.getAttribute("data-forge-type"),
    text: (c.innerText || "").replace(/\s+/g, " ").trim().slice(0, 28),
  }));
}, parentId);

const pick = await p.evaluate(() => {
  const all = [...document.querySelectorAll("[data-forge-id]")];
  const kidsOf = (el) => [...el.children].filter((c) => c.matches?.("[data-forge-id]"));
  for (const parent of all) {
    const kids = kidsOf(parent).filter((c) => !kidsOf(c).length && c.getAttribute("data-forge-type") === "Text");
    const named = kids.filter((c) => (c.innerText || "").trim().length > 2);
    if (named.length < 2) continue;
    const a = named[0], c = named[1];
    const ra = a.getBoundingClientRect(), rc = c.getBoundingClientRect();
    if (!(ra.width > 40 && rc.width > 40 && ra.top > 120 && rc.top > 120)) continue;
    return {
      parent: parent.getAttribute("data-forge-id"),
      a: { id: a.getAttribute("data-forge-id"), text: (a.innerText || "").trim(), x: ra.left + ra.width / 2, y: ra.top + ra.height / 2 },
      b: { id: c.getAttribute("data-forge-id"), text: (c.innerText || "").trim(), x: rc.left + rc.width / 2, y: rc.top + rc.height / 2 },
    };
  }
  return null;
});
if (!pick) { console.log("NO PAIR"); await b.close(); process.exit(1); }
report.pick = pick;
report.before = await slots(pick.parent);

// Select the source, then drag it onto the other block in Swap mode.
await p.mouse.click(pick.a.x, pick.a.y);
await sl(400);
report.drag = await p.evaluate(async ({ sourceId, targetId, x, y }) => {
  const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id) || null;
  const source = byId(sourceId), target = byId(targetId);
  if (!source || !target) return { error: "missing" };
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  fire(source, "dragstart");
  await new Promise((r) => setTimeout(r, 80));
  for (let i = 0; i < 10; i++) { fire(target, "dragover", { clientX: x, clientY: y }); await new Promise((r) => requestAnimationFrame(() => r())); }
  fire(target, "drop", { clientX: x, clientY: y });
  fire(source, "dragend");
  await new Promise((r) => setTimeout(r, 600));
  return { toast: (document.body.innerText.match(/(Swapped|Moved|Copied)[^\n]{0,60}/) || [""])[0] };
}, { sourceId: pick.a.id, targetId: pick.b.id, x: pick.b.x, y: pick.b.y });
await sl(500);
report.after = await slots(pick.parent);
report.swapped = Boolean(
  report.after &&
    report.after.some((s) => s.id === pick.a.id && s.text === pick.b.text) &&
    report.after.some((s) => s.id === pick.b.id && s.text === pick.a.text),
);
await p.screenshot({ path: `/downloads/${prefix}-1-swapped.png` });

// One undo.
await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
await p.keyboard.down("Control"); await p.keyboard.press("KeyZ"); await p.keyboard.up("Control");
await sl(800);
report.afterUndo = await slots(pick.parent);
report.undoRestores = JSON.stringify(report.afterUndo) === JSON.stringify(report.before);
await p.screenshot({ path: `/downloads/${prefix}-2-undo.png` });

// 2. A container swapped with a leaf: the shape of the slot changes, and nothing may be duplicated.
const containerPick = await p.evaluate(() => {
  const all = [...document.querySelectorAll("[data-forge-id]")];
  const kidsOf = (el) => [...el.children].filter((c) => c.matches?.("[data-forge-id]"));
  for (const parent of all) {
    const kids = kidsOf(parent);
    if (kids.length < 2) continue;
    const box = kids.find((c) => kidsOf(c).length > 0 && c.getAttribute("data-forge-type") !== "Page");
    const leaf = kids.find((c) => !kidsOf(c).length && (c.innerText || "").trim().length > 2);
    if (!box || !leaf) continue;
    const rb = box.getBoundingClientRect(), rl = leaf.getBoundingClientRect();
    if (!(rb.width > 40 && rl.width > 40 && rb.top > 120 && rl.top > 120)) continue;
    return {
      parent: parent.getAttribute("data-forge-id"),
      box: { id: box.getAttribute("data-forge-id"), text: (box.innerText || "").replace(/\s+/g, " ").trim().slice(0, 28) },
      leaf: { id: leaf.getAttribute("data-forge-id"), text: (leaf.innerText || "").replace(/\s+/g, " ").trim().slice(0, 28), x: rl.left + rl.width / 2, y: rl.top + rl.height / 2 },
    };
  }
  return null;
});
report.containerPick = containerPick;
if (containerPick) {
  // Select the container from the layer tree (a click on the canvas would pick its child).
  await p.evaluate(() => [...document.querySelectorAll("button")].find((x) => (x.textContent || "").trim().toLowerCase() === "layers")?.click());
  await sl(700);
  const rowAt = await p.evaluate((id) => {
    const el = document.querySelector(`[data-layer-id="${id}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + 60, y: r.top + r.height / 2 };
  }, containerPick.box.id);
  if (rowAt) await p.mouse.click(rowAt.x, rowAt.y);
  await sl(600);
  report.containerBefore = await slots(containerPick.parent);
  report.containerDrag = await p.evaluate(async ({ sourceId, targetId, x, y }) => {
    const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id) || null;
    const source = byId(sourceId), target = byId(targetId);
    if (!source || !target) return { error: "missing" };
    const dt = new DataTransfer();
    const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
    fire(source, "dragstart");
    await new Promise((r) => setTimeout(r, 80));
    for (let i = 0; i < 10; i++) { fire(target, "dragover", { clientX: x, clientY: y }); await new Promise((r) => requestAnimationFrame(() => r())); }
    fire(target, "drop", { clientX: x, clientY: y });
    fire(source, "dragend");
    await new Promise((r) => setTimeout(r, 600));
    return { toast: (document.body.innerText.match(/(Swapped|Moved|Copied)[^\n]{0,60}/) || [""])[0] };
  }, { sourceId: containerPick.box.id, targetId: containerPick.leaf.id, x: containerPick.leaf.x, y: containerPick.leaf.y });
  await sl(500);
  report.containerAfter = await slots(containerPick.parent);
  report.duplicateIdsAfterSwap = await p.evaluate(() => {
    const ids = [...document.querySelectorAll("[data-forge-id]")].map((e) => e.getAttribute("data-forge-id"));
    const seen = new Set(), dup = new Set();
    for (const id of ids) { if (seen.has(id)) dup.add(id); seen.add(id); }
    return { total: ids.length, unique: seen.size, duplicates: [...dup].slice(0, 6) };
  });
  await p.screenshot({ path: `/downloads/${prefix}-3-container-swap.png` });
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await p.keyboard.down("Control"); await p.keyboard.press("KeyZ"); await p.keyboard.up("Control");
  await sl(800);
  report.containerAfterUndo = await slots(containerPick.parent);
  report.containerUndoRestores = JSON.stringify(report.containerAfterUndo) === JSON.stringify(report.containerBefore);
  await p.screenshot({ path: `/downloads/${prefix}-4-container-undo.png` });
}

// 3. In Swap mode, a drop on the page background: does it copy the block instead of doing nothing?
report.pageDrop = await p.evaluate(async () => {
  const page = document.querySelector('[data-forge-type="Page"]');
  const text = [...document.querySelectorAll('[data-forge-type="Text"]')].find((e) => (e.innerText || "").trim().length > 3 && e.getBoundingClientRect().top > 200);
  if (!page || !text) return { error: "missing" };
  const label = (text.innerText || "").trim();
  const count = () => [...document.querySelectorAll('[data-forge-type="Text"]')].filter((e) => (e.innerText || "").trim() === label).length;
  const before = count();
  const r = page.getBoundingClientRect();
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  fire(text, "dragstart");
  await new Promise((res) => setTimeout(res, 80));
  // Low in the page, away from its children, so the drop lands on the page itself.
  const x = r.left + r.width - 12, y = r.top + r.height - 12;
  for (let i = 0; i < 8; i++) { fire(page, "dragover", { clientX: x, clientY: y }); await new Promise((res) => requestAnimationFrame(() => res())); }
  fire(page, "drop", { clientX: x, clientY: y });
  fire(text, "dragend");
  await new Promise((res) => setTimeout(res, 600));
  return { label, before, after: count(), toast: (document.body.innerText.match(/(Swapped|Moved|Copied)[^\n]{0,60}/) || [""])[0] };
});

console.log(JSON.stringify(report, null, 1));
await b.close();
