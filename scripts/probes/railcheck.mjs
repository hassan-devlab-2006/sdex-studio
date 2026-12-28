/** Every rail destination: what opened, what the rail lit, and how you get back. */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const prefix = process.argv[3] || "rail";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const labels = ["Projects", "Library", "Characters", "Agents", "Plans", "Settings"];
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
  await sl(1200);
  const opened = await p.evaluate(() => {
    const nav = document.querySelector('nav[aria-label="Workspace"]');
    const lit = nav ? [...nav.querySelectorAll("button")].filter((x) => x.getAttribute("aria-current") === "page").map((x) => (x.getAttribute("title") || "").trim()) : [];
    const railVisible = nav ? nav.getBoundingClientRect().width > 40 : false;
    const screens = [...document.querySelectorAll('[role="dialog"]')].filter((e) => e.offsetParent !== null).map((e) => e.getAttribute("aria-label"));
    const leftPanel = document.querySelector('aside[aria-label="Library"], aside[aria-label="Projects"]');
    const canvasThere = Boolean(document.querySelector("[data-preview-body]"));
    const back = [...document.querySelectorAll("button")].filter((x) => /back to editor|close pricing|^close$/i.test((x.getAttribute("aria-label") || x.textContent || "").trim())).map((x) => (x.getAttribute("aria-label") || x.textContent || "").trim());
    return { lit, railVisible, screens, leftPanel: Boolean(leftPanel), canvasThere, back };
  });
  // Back to the editor by the screen's own control.
  let backHow = null;
  if (opened.back.length) {
    const target = await p.evaluate(() => {
      const btn = [...document.querySelectorAll("button")].find((x) => /back to editor|close pricing/i.test((x.getAttribute("aria-label") || x.textContent || "").trim()));
      if (!btn) return null;
      const r = btn.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, label: (btn.getAttribute("aria-label") || btn.textContent || "").trim() };
    });
    if (target) {
      await p.mouse.click(target.x, target.y);
      await sl(900);
      backHow = { control: target.label, returnedToEditor: await p.evaluate(() => Boolean(document.querySelector("[data-preview-body]")) && !document.querySelector('[role="dialog"]')) };
    }
  }
  await p.screenshot({ path: `/downloads/${prefix}-${label.toLowerCase()}.png` });
  out.push({ label, opened, backHow });
  await p.close();
}
console.log(JSON.stringify(out, null, 1));
await b.close();
