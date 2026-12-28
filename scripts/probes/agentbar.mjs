/** The agent's way in moved to the top bar, and with nothing connected the editor says nothing about it. */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const out = {};
for (const [w, h] of [[1920, 1080], [1440, 900]]) {
  const ctx = await b.createBrowserContext();
  const p = await ctx.newPage();
  await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
  if (!(await openEditor(p, base))) { out[w] = "NOEDITOR"; await ctx.close(); continue; }
  await sl(2500);
  const r = {};
  r.agentButton = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="agent-toggle"]');
    if (!el) return null;
    const x = el.getBoundingClientRect();
    const prev = el.previousElementSibling;
    return { label: (el.innerText || "").trim(), top: Math.round(x.top), right: Math.round(x.right), beforeExport: Boolean(el.nextElementSibling && /export/i.test(el.nextElementSibling.innerText || "")) };
  });
  r.canvasChatButtonGone = await p.evaluate(() => !document.querySelector('[data-testid="chat-toggle"]'));
  r.pillGone = await p.evaluate(() => !document.querySelector('[data-testid="agent-status"]'));
  r.paneOnLoad = await p.evaluate(() => Boolean(document.querySelector('[data-testid="agent-chat"]')));
  const at = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="agent-toggle"]');
    const x = el.getBoundingClientRect();
    return { x: x.left + x.width / 2, y: x.top + x.height / 2 };
  });
  await p.mouse.click(at.x, at.y);
  await sl(700);
  r.paneAfterClick = await p.evaluate(() => Boolean(document.querySelector('[data-testid="agent-chat"]')));
  r.previewWidth = await p.evaluate(() => Math.round(document.querySelector("[data-preview-body]").getBoundingClientRect().width));
  await p.screenshot({ path: `/downloads/agentbar-${w}.png` });
  await p.keyboard.press("Escape");
  await sl(400);
  r.paneAfterEscape = await p.evaluate(() => Boolean(document.querySelector('[data-testid="agent-chat"]')));
  out[w] = r;
  await ctx.close();
}
console.log(JSON.stringify(out, null, 1));
await b.close();
