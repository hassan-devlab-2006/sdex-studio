/**
 * Hover every icon-only control and see whether anything tells the person what it does.
 * A Radix tooltip only exists while it is showing, so this is the only honest way to measure it.
 *
 * Usage: node labelhover.mjs [base-url]
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) {
  console.log("NOEDITOR");
  await b.close();
  process.exit(1);
}
await sl(2500);

const targets = await p.evaluate(() => {
  const out = [];
  const seen = new Set();
  for (const el of document.querySelectorAll("button, [role='button'], a[href]")) {
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) continue;
    if (!el.checkVisibility || !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    if (el.closest("[aria-hidden='true'], [inert]")) continue;
    if ((el.innerText || "").trim()) continue; // it says what it is
    if (el.getAttribute("title")) continue; // native tooltip is there
    const name = el.getAttribute("aria-label") || el.getAttribute("data-testid") || el.className.toString().slice(0, 30);
    if (seen.has(name)) continue;
    seen.add(name);
    out.push({ name, x: r.left + r.width / 2, y: r.top + r.height / 2, tid: el.getAttribute("data-testid") });
  }
  return out;
});

const missing = [];
const have = [];
for (const t of targets.slice(0, 60)) {
  await p.mouse.move(t.x, t.y);
  await sl(120);
  await p.mouse.move(t.x + 1, t.y);
  let text = "";
  for (let i = 0; i < 10; i++) {
    await sl(150);
    text = await p.evaluate(() => {
      const tip = document.querySelector('[role="tooltip"], [data-radix-popper-content-wrapper]');
      return tip ? (tip.textContent || "").trim() : "";
    });
    if (text) break;
  }
  (text ? have : missing).push({ ...t, tip: text || undefined });
  await p.mouse.move(5, 600);
  await sl(80);
}
console.log(JSON.stringify({ iconOnly: targets.length, checked: Math.min(targets.length, 60), withTooltip: have.length, missing }, null, 1));
await b.close();
