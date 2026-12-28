/** The chat pane at the widths people actually use, with nothing behind it. */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const out = {};
for (const [w, h] of [[1440, 900], [1920, 1080]]) {
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  if (!(await openEditor(p, base))) { out[w] = "NOEDITOR"; await ctx.close(); continue; }
  await sl(2500);
  const t = await p.evaluate(() => { const el = document.querySelector('[data-testid="chat-toggle"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  if (t) { await p.mouse.click(t.x, t.y); await sl(700); }
  out[w] = await p.evaluate(() => {
    const pane = document.querySelector('[data-testid="agent-chat"]');
    const canvas = document.querySelector('[data-preview-body]');
    const props = document.querySelector('aside[aria-label="Properties"]');
    const r = (el) => (el ? Math.round(el.getBoundingClientRect().width) : null);
    return { pane: r(pane), canvas: r(canvas), properties: r(props), overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth };
  });
  await p.screenshot({ path: `/downloads/chat-w${w}.png` });
  await ctx.close();
}
console.log(JSON.stringify(out, null, 1));
await b.close();
