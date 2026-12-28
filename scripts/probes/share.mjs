/** The Agents screen after connecting: the editor says the agent can read and write this work. */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "https://sdex-studio.vercel.app";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 200)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);
await p.evaluate(() => { const el = [...document.querySelectorAll("button")].find((e) => /^agents$/i.test((e.innerText || "").trim())); if (el) el.click(); });
await sl(1500);
const out = {};
out.opened = await p.evaluate(() => Boolean(document.querySelector('[data-testid="screen-agents"]')));
await p.evaluate(() => { const el = [...document.querySelectorAll("button")].find((e) => /create api key/i.test((e.innerText || "").trim())); if (el) el.click(); });
await sl(5000);
out.share = await p.evaluate(() => {
  const el = document.querySelector('[data-testid="editor-share"]');
  return el ? { text: (el.innerText || "").trim(), ok: el.getAttribute("data-ok") } : null;
});
await p.screenshot({ path: "/downloads/share-1-agents.png" });
console.log(JSON.stringify(out, null, 2));
await b.close();
