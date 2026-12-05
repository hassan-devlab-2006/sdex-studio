/**
 * Does a cross-project swap, and the undo after it, leave every page's fill exactly as it was?
 * Reads the page fill of each preview from the tree itself, and the properties panel's own value,
 * before the drag, with the report open, after Cancel, after Swap them, and after one Ctrl+Z.
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "https://sdex-studio.vercel.app";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);

const state = () => p.evaluate(() => {
  const frames = [...document.querySelectorAll("[data-preview-body]")];
  const pages = frames.map((frame) => {
    const caption = frame.closest("[data-caption]") ?? document.querySelector(`[data-caption]`);
    const wrap = frame.closest(".relative.flex.min-h-0.flex-1.flex-col");
    const cap = wrap?.querySelector("[data-caption]");
    const name = cap?.innerText?.split("\n")[0]?.trim() ?? "?";
    const root = frame.querySelector("[data-forge-id]");
    return {
      project: name,
      pageId: root?.getAttribute("data-forge-id") ?? null,
      fill: root ? (root.style.backgroundColor || root.style.background || "(none inline)") : null,
      computed: root ? getComputedStyle(root).backgroundColor : null,
    };
  });
  const docLabel = document.querySelector('[data-testid="panel-document"]')?.innerText?.trim() ?? null;
  // The Fill row in the properties panel: the input that follows the label.
  let panelFill = null;
  const nodes = [...document.querySelectorAll('[data-testid="panel-document"], aside')];
  const panel = [...document.querySelectorAll("aside")].find((a) => (a.getAttribute("aria-label") || "") === "Properties");
  if (panel) {
    const labels = [...panel.querySelectorAll("span, label, div")].filter((e) => (e.textContent || "").trim() === "Fill");
    for (const l of labels) {
      const row = l.closest("label") ?? l.parentElement?.parentElement;
      const input = row?.querySelector("input");
      if (input) { panelFill = input.value; break; }
    }
  }
  return { pages, docLabel, panelFill };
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
    .map((e) => { const r = e.getBoundingClientRect(); return { id: e.getAttribute("data-forge-id"), text: (e.innerText || "").trim().slice(0, 20), y: r.top }; })
    .filter((e) => e.y > 120);
  const frames = [...document.querySelectorAll("[data-preview-body]")];
  return { a: leaves(frames[0]), b: leaves(frames[1]) };
});
const src = pick.a[1], dst = pick.b[1];

const out = { url: await p.evaluate(() => location.href), pair: { source: src.text, target: dst.text } };
out.before = await state();
await dragOnto(src.id, dst.id);
out.reportOpen = await state();
await click("migration-cancel");
out.afterCancel = await state();
await dragOnto(src.id, dst.id);
await click("migration-apply");
out.afterSwap = await state();
await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
await p.keyboard.down("Control"); await p.keyboard.press("KeyZ"); await p.keyboard.up("Control");
await sl(900);
out.afterUndo = await state();

const fills = (s) => s.pages.map((pg) => `${pg.project}=${pg.fill}`).join(" | ");
out.summary = {
  before: fills(out.before),
  reportOpen: fills(out.reportOpen),
  afterCancel: fills(out.afterCancel),
  afterSwap: fills(out.afterSwap),
  afterUndo: fills(out.afterUndo),
  panelBefore: `${out.before.docLabel} fill=${out.before.panelFill}`,
  panelAfterSwap: `${out.afterSwap.docLabel} fill=${out.afterSwap.panelFill}`,
  panelAfterUndo: `${out.afterUndo.docLabel} fill=${out.afterUndo.panelFill}`,
  perPageRestored: out.before.pages.every((pg, i) => out.afterUndo.pages[i]?.fill === pg.fill && out.afterUndo.pages[i]?.pageId === pg.pageId),
};
console.log(JSON.stringify(out, null, 1));
await b.close();
