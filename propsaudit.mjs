/** The properties panel: how wide, whose document, what it says when mixed, what it says with nothing selected. */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const prefix = process.argv[3] || "props";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 200)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);
const out = {};

const panel = () => p.evaluate(() => {
  const el = document.querySelector('aside[aria-label="Properties"]');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return {
    width: Math.round(r.width),
    header: (document.querySelector('aside[aria-label="Properties"] [data-testid="panel-header"]')?.innerText || "").replace(/\s+/g, " ").trim(),
    count: (document.querySelector('[data-testid="panel-count"]')?.textContent || "").trim(),
    document: (document.querySelector('[data-testid="panel-document"]')?.textContent || "").trim(),
    mixedRows: [...document.querySelectorAll('[aria-label="Properties"] input')].filter((i) => (i.placeholder || "") === "Mixed").length +
      [...document.querySelectorAll('[aria-label="Properties"] div')].filter((d) => d.children.length === 0 && (d.textContent || "").trim() === "Mixed").length,
    inputs: [...document.querySelectorAll('[aria-label="Properties"] input')].slice(0, 8).map((i) => ({ label: i.getAttribute("aria-label"), value: i.value, placeholder: i.placeholder })),
  };
});
const canvasWidth = () => p.evaluate(() => {
  const f = document.querySelector("[data-preview-body]");
  return f ? Math.round(f.getBoundingClientRect().width) : null;
});

// One block selected.
const pick = await p.evaluate(() => {
  const texts = [...document.querySelectorAll('[data-forge-type="Text"]')].filter((e) => (e.innerText || "").trim().length > 2 && e.getBoundingClientRect().top > 150);
  // Two blocks that really do differ, so the mixed state is a mixed state.
  const a = texts[0];
  // A second block that really carries a different fill, so the panel has something to call mixed.
  const boxes = [...document.querySelectorAll('[data-forge-type="Box"],[data-forge-type="Card"],[data-forge-type="Stack"]')]
    .filter((e) => { const bg = getComputedStyle(e).backgroundColor; const r = e.getBoundingClientRect(); return bg && bg !== "rgba(0, 0, 0, 0)" && r.width > 60 && r.height > 30 && r.top > 150; });
  const b2 = boxes[0] || texts[1];
  if (!a) return null;
  const ra = a.getBoundingClientRect(), rb = b2?.getBoundingClientRect();
  return { a: { x: ra.left + ra.width / 2, y: ra.top + ra.height / 2 }, b: rb ? { x: rb.left + rb.width / 2, y: rb.top + rb.height / 2 } : null };
});
if (pick) {
  await p.mouse.click(pick.a.x, pick.a.y);
  await sl(600);
  out.single = await panel();
  out.canvas = await canvasWidth();
  await p.screenshot({ path: `/downloads/${prefix}-1-single.png` });
  // Two blocks with different looks: mixed.
  if (pick.b) {
    await p.keyboard.down("Shift");
    await p.mouse.click(pick.b.x, pick.b.y);
    await p.keyboard.up("Shift");
    await sl(700);
    out.mixed = await panel();
    await p.screenshot({ path: `/downloads/${prefix}-2-mixed.png` });
  }
}
// Nothing selected.
await p.keyboard.press("Escape");
await p.evaluate(() => { const el = document.querySelector("[data-caption]"); el?.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
await sl(300);
await p.mouse.click(700, 15);
await sl(600);
out.nothing = await panel();
out.nothingSections = await p.evaluate(() => [...document.querySelectorAll('[aria-label="Properties"] button[aria-expanded]')].map((b2) => (b2.textContent || "").replace(/\s+/g, " ").trim()).slice(0, 8));
await p.screenshot({ path: `/downloads/${prefix}-3-nothing.png` });
console.log(JSON.stringify(out, null, 1));
await b.close();
