/**
 * The chat pane as a manual builder meets it: it floats over the canvas, it never takes space from
 * the page, it stays clear of the properties column, the toolbar and the status bar, and Escape
 * closes it without clearing the selection.
 *
 * Usage: node chatfloat.mjs [base-url]
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const out = {};

const rects = () => {
  const r = (el) => {
    if (!el) return null;
    const x = el.getBoundingClientRect();
    return { l: Math.round(x.left), t: Math.round(x.top), r: Math.round(x.right), b: Math.round(x.bottom), w: Math.round(x.width) };
  };
  const pane = document.querySelector('[data-testid="agent-chat"]');
  const props = document.querySelector('aside[aria-label="Properties"]');
  const prev = document.querySelector("[data-preview-body]");
  const bar = document.querySelector('[data-testid="selection-action-bar"]');
  let barOnTop = null;
  if (bar) {
    const x = bar.getBoundingClientRect();
    const hit = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2);
    barOnTop = Boolean(hit && (bar === hit || bar.contains(hit)));
  }
  const p = r(pane);
  return {
    pane: p,
    props: r(props),
    preview: r(prev),
    bar: r(bar),
    barOnTop,
    paneClearsProps: p && r(props) ? p.r <= r(props).l : null,
    paneClearsToolbar: p ? p.t >= 44 : null,
    paneClearsStatus: p ? p.b <= window.innerHeight - 44 : null,
    docScrollX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
  };
};

for (const [w, h] of [[1920, 1080], [1440, 900]]) {
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 200)));
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  if (!(await openEditor(p, base))) {
    out[w] = "NOEDITOR";
    await ctx.close();
    continue;
  }
  await sl(2500);
  const res = {};
  res.closed = await p.evaluate(rects);
  const toggle = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="chat-toggle"]');
    if (!el) return null;
    const x = el.getBoundingClientRect();
    return { x: x.left + x.width / 2, y: x.top + x.height / 2 };
  });
  res.paneOnLoad = res.closed.pane !== null;
  if (toggle) {
    await p.mouse.click(toggle.x, toggle.y);
    await sl(700);
  }
  res.opened = await p.evaluate(rects);
  // A block selected while the pane is open: the action bar has to stay readable and clickable.
  const heading = await p.evaluate(() => {
    const el = [...document.querySelectorAll("[data-forge-id]")].find((e) => {
      const x = e.getBoundingClientRect();
      return e.getAttribute("data-forge-type") === "Heading" && x.width > 120 && x.top > 80 && x.bottom < window.innerHeight - 80;
    });
    if (!el) return null;
    const x = el.getBoundingClientRect();
    return { id: el.getAttribute("data-forge-id"), x: x.left + Math.min(40, x.width / 2), y: x.top + x.height / 2 };
  });
  if (heading) {
    await p.mouse.click(heading.x, heading.y);
    await sl(500);
  }
  res.withSelection = await p.evaluate(rects);
  res.selectedBeforeEscape = await p.evaluate((id) => document.querySelector(`[data-forge-id="${id}"]`)?.getAttribute("data-selected") === "true", heading?.id ?? "");
  await p.keyboard.press("Escape");
  await sl(500);
  res.afterEscape = await p.evaluate(rects);
  res.selectionKeptAfterEscape = await p.evaluate((id) => document.querySelector(`[data-forge-id="${id}"]`)?.getAttribute("data-selected") === "true", heading?.id ?? "");
  await p.screenshot({ path: `/downloads/float-${w}.png` });
  // And the pane back open for the screenshot that shows it in use.
  if (toggle) {
    await p.mouse.click(toggle.x, toggle.y);
    await sl(600);
    await p.screenshot({ path: `/downloads/float-${w}-open.png` });
  }
  out[w] = res;
  await ctx.close();
}
console.log(JSON.stringify(out, null, 1));
await b.close();
