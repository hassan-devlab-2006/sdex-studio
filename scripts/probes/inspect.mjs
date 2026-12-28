import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);
const out = {};
out.libSections = await p.evaluate(() => {
  const wrap = document.querySelector('[data-testid="library-wrap"]');
  if (!wrap) return "no wrap";
  return [...wrap.querySelectorAll("button")].map((x) => (x.innerText || "").trim()).filter(Boolean).slice(0, 40);
});
out.panelHeader = await p.evaluate(() => document.querySelector('[data-testid="panel-header"]')?.innerText);
out.libAllChips = await p.evaluate(() => {
  const wrap = document.querySelector('[data-testid="lib-all"]');
  if (!wrap) return null;
  return [...wrap.querySelectorAll("button")].map((x) => (x.innerText || "").trim()).slice(0, 30);
});
out.bottomButtons = await p.evaluate(() => {
  const f = document.querySelector("footer");
  if (!f) return null;
  return [...f.querySelectorAll("button")].map((x) => ({ t: (x.innerText || "").trim().slice(0, 24), a: x.getAttribute("aria-label"), tid: x.getAttribute("data-testid") }));
});
out.dialogs = await p.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => ({ label: e.getAttribute("aria-label"), text: (e.innerText || "").slice(0, 120) })));
out.nagSource = await p.evaluate(() => {
  const el = [...document.querySelectorAll("body *")].find((e) => !e.children.length && /API keys, connections/i.test(e.textContent || ""));
  if (!el) return null;
  const chain = [];
  let cur = el;
  for (let i = 0; i < 5 && cur; i++) { chain.push({ tag: cur.tagName, tid: cur.getAttribute?.("data-testid"), aria: cur.getAttribute?.("aria-label"), cls: (cur.className || "").toString().slice(0, 60) }); cur = cur.parentElement; }
  const r = el.getBoundingClientRect();
  return { chain, rect: { w: Math.round(r.width), h: Math.round(r.height), t: Math.round(r.top) } };
});
console.log(JSON.stringify(out, null, 1));
await b.close();
