/** For each rail destination: what appears, where, and does the rail mark it? */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const labels = ["Projects", "Library", "Agents", "Characters", "Plans", "Settings"];
const out = [];
for (const label of labels) {
  const p = await b.newPage();
  await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  if (!(await openEditor(p, base))) { out.push({ label, error: "no editor" }); await p.close(); continue; }
  await sl(2200);
  const at = await p.evaluate((want) => {
    const btn = [...document.querySelectorAll('nav[aria-label="Workspace"] button')].find((x) => (x.getAttribute("title") || "").trim() === want);
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, label);
  if (!at) { out.push({ label, error: "no button" }); await p.close(); continue; }
  await p.mouse.click(at.x, at.y);
  await sl(1100);
  const s = await p.evaluate(() => {
    const pick = (x, y) => document.elementFromPoint(x, y);
    const left = pick(190, 320);
    const canvas = pick(900, 520);
    const nav = document.querySelector('nav[aria-label="Workspace"]');
    const cover = pick(900, 200);
    return {
      leftPanelText: left ? (left.closest("aside,section,div")?.innerText || "").replace(/\s+/g, " ").slice(0, 90) : null,
      canvasStillThere: Boolean(canvas?.closest("[data-preview-body]")),
      overlayAtTop: cover ? (cover.className || "").toString().slice(0, 60) : null,
      railCurrent: nav ? [...nav.querySelectorAll("button")].filter((x) => x.getAttribute("aria-current") === "page").map((x) => (x.getAttribute("title") || "").trim()) : [],
    };
  });
  out.push({ label, ...s });
  await p.screenshot({ path: `/downloads/rail-${label.toLowerCase()}.png` });
  await p.close();
}
console.log(JSON.stringify(out, null, 1));
await b.close();
