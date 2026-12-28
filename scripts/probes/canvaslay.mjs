/** Whole window at 1920: are both previews fully on screen, and does the gap stay empty? */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const prefix = process.argv[3] || "lay";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 200)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);
const geom = () => p.evaluate(() => {
  const frames = [...document.querySelectorAll("[data-preview-body]")];
  const win = { w: innerWidth, h: innerHeight };
  return {
    win,
    frames: frames.map((f) => {
      const r = f.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), fullyOnScreen: r.top >= 0 && r.bottom <= innerHeight, scrollable: f.scrollHeight > f.clientHeight + 2 };
    }),
    gap: frames.length > 1 ? Math.round(frames[1].getBoundingClientRect().top - frames[0].getBoundingClientRect().bottom) : null,
    text: document.body.innerText.match(/Drag between previews|in view/g) || [],
  };
});
const g = await geom();
await p.screenshot({ path: `/downloads/${prefix}-1-two.png` });
console.log(JSON.stringify(g, null, 1));
await b.close();
