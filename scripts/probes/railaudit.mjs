/** Does every rail destination do something visible, and does the rail say where you are? */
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

const items = await p.evaluate(() => {
  const nav = document.querySelector('nav[aria-label="Workspace"]');
  if (!nav) return [];
  return [...nav.querySelectorAll("button")].map((btn) => {
    const r = btn.getBoundingClientRect();
    return { label: (btn.getAttribute("title") || btn.innerText || "").trim(), x: r.left + r.width / 2, y: r.top + r.height / 2, current: btn.getAttribute("aria-current") };
  });
});

const snap = () => p.evaluate(() => {
  const nav = document.querySelector('nav[aria-label="Workspace"]');
  const dialogs = [...document.querySelectorAll('[role="dialog"], [data-testid$="-screen"]')].filter((e) => e.offsetParent !== null).length;
  const text = (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 4000);
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return {
    hash: h,
    dialogs,
    current: nav ? [...nav.querySelectorAll("button")].filter((x) => x.getAttribute("aria-current") === "page").map((x) => (x.getAttribute("title") || "").trim()) : [],
    leftHeader: (document.querySelector('[data-testid="library-head"], [data-testid="panel-title"]')?.textContent || "").trim(),
    bodyHead: text.slice(0, 160),
  };
});

const results = [];
const base0 = await snap();
for (const item of items) {
  await p.mouse.click(item.x, item.y);
  await sl(900);
  const s = await snap();
  results.push({ label: item.label, changed: s.hash !== base0.hash, dialogs: s.dialogs, current: s.current, head: s.bodyHead.slice(0, 90) });
  // back to the board
  await p.keyboard.press("Escape");
  await sl(400);
  const closeBtn = await p.evaluate(() => {
    const btn = [...document.querySelectorAll("button")].find((x) => (x.getAttribute("aria-label") || "").toLowerCase() === "close");
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  if (closeBtn) { await p.mouse.click(closeBtn.x, closeBtn.y); await sl(500); }
  else { await p.mouse.click(item.x, item.y); await sl(400); }
}
console.log(JSON.stringify({ items: items.map((i) => i.label), results }, null, 1));
await b.close();
