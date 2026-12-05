/**
 * Survey: across the shipped templates, how many text blocks paint outside their own box?
 *
 * A block is flagged when its own text range reaches above, below or past its border box by more
 * than a pixel - which is exactly the case the selection outline cannot hug. Progress is written
 * after every template so the run can be watched or resumed.
 *
 * Usage: node overflow-survey.mjs [limit]
 */
import fs from "node:fs";
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const limit = Number(process.argv[2] || 400);
const OUT = "/tmp/survey.json";

const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, "http://localhost:3100"))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);

// Open the side picker on its templates tab: it is the one place every shipped template is listed.
await p.evaluate(() => window.dispatchEvent(new CustomEvent("forge-open-picker", { detail: "plat" })));
await sl(1500);

const names = await p.evaluate(() =>
  [...document.querySelectorAll('[data-testid="asset-item"]')].map((el) => (el.textContent || "").trim().split("\n")[0]),
);
console.log("templates listed:", names.length);

const measure = () =>
  p.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll("[data-forge-id]")) {
      const type = el.getAttribute("data-forge-type");
      if (!["Text", "Heading", "Button", "Badge", "Label"].includes(type)) continue;
      if (el.children.length) continue;
      const text = (el.textContent || "").trim();
      if (!text) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 2) continue;
      const range = document.createRange();
      range.selectNodeContents(el);
      const t = range.getBoundingClientRect();
      if (!t.height) continue;
      const cs = getComputedStyle(el);
      out.push({
        id: el.getAttribute("data-forge-id"),
        type,
        text: text.slice(0, 48),
        elH: Math.round(r.height),
        textH: Math.round(t.height),
        above: +(r.top - t.top).toFixed(1),
        below: +(t.bottom - r.bottom).toFixed(1),
        right: +(t.right - r.right).toFixed(1),
        height: cs.height,
        lineHeight: cs.lineHeight,
        padding: cs.padding,
        fontSize: cs.fontSize,
      });
    }
    return out;
  });

const seen = new Set();
const rows = [];
const templates = [];
let done = 0;

for (let i = 0; i < Math.min(names.length, limit); i++) {
  const picked = await p.evaluate((index) => {
    const items = [...document.querySelectorAll('[data-testid="asset-item"]')];
    const el = items[index];
    if (!el) return null;
    const label = (el.textContent || "").trim().split("\n")[0];
    el.click();
    return label;
  }, i);
  if (!picked) continue;
  await sl(1400);
  const found = await measure();
  const fresh = found.filter((row) => !seen.has(row.id));
  fresh.forEach((row) => seen.add(row.id));
  const flagged = fresh.filter((row) => row.above > 1 || row.below > 1 || row.right > 1);
  templates.push({ name: picked, blocks: fresh.length, flagged: flagged.length, worst: flagged.slice().sort((x, y) => Math.max(y.above, y.below) - Math.max(x.above, x.below))[0] ?? null });
  rows.push(...flagged.map((row) => ({ ...row, template: picked })));
  done += 1;
  fs.writeFileSync(OUT, JSON.stringify({ done, total: Math.min(names.length, limit), templates, rows }, null, 1));
  if (done % 20 === 0) console.log("done", done, "flagged so far", rows.length);
}

console.log("FINISHED", JSON.stringify({ templates: templates.length, blocks: seen.size, flagged: rows.length }, null, 1));
await b.close();
