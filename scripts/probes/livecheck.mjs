/**
 * The same gestures on the deployed build: click a layer row, shift-click a second, group from the
 * tree, save, reload, and ungroup, checking that the canvas and the tree agree at every step.
 *
 * Usage: node livecheck.mjs <base-url> [prefix]
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "https://sdex-studio.vercel.app";
const prefix = process.argv[3] || "live";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 300)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);

const report = { url: await p.evaluate(() => location.href) };
const state = () => p.evaluate(() => ({
  url: location.href,
  canvas: [...document.querySelectorAll('[data-selected="true"]')].map((e) => e.getAttribute("data-forge-id")),
  tree: [...document.querySelectorAll("[data-layer-id]")].filter((e) => e.getAttribute("aria-selected") === "true").map((e) => e.getAttribute("data-layer-id")),
  bar: (() => {
    const bar = document.querySelector('[data-testid="selection-action-bar"]');
    return bar ? [...bar.querySelectorAll("button")].map((x) => x.getAttribute("aria-label")).filter(Boolean) : null;
  })(),
  panel: (() => {
    const aside = [...document.querySelectorAll("aside")].pop();
    return aside ? (aside.textContent || "").replace(/\s+/g, " ").slice(0, 50) : null;
  })(),
}));
const openLayers = async () => {
  const at = await p.evaluate(() => {
    const btn = [...document.querySelectorAll("button")].find((x) => (x.textContent || "").trim().toLowerCase() === "layers");
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  if (at) await p.mouse.click(at.x, at.y);
  await sl(700);
};
const rows = () => p.evaluate(() => [...document.querySelectorAll('[role="treeitem"]')].map((row) => {
  const hit = row.querySelector("[data-layer-id]");
  const r = row.getBoundingClientRect();
  return {
    id: hit ? hit.getAttribute("data-layer-id") : null,
    level: Number(row.getAttribute("aria-level") || 0),
    text: (row.textContent || "").replace(/\s+/g, " ").trim().slice(0, 20),
    x: r.left + Math.min(90, r.width / 2),
    y: r.top + r.height / 2,
  };
}).filter((r) => r.id));
const clickBar = async (label) => {
  const at = await p.evaluate((l) => {
    const el = document.querySelector(`[data-testid="selection-action-bar"] button[aria-label="${l}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, label);
  if (!at) return false;
  await p.mouse.click(at.x, at.y);
  return true;
};

await openLayers();
const all = await rows();
report.rows = all.slice(0, 8).map((r) => `${r.level}:${r.text}`);
const level = all.find((r, i) => all[i + 1] && all[i + 1].level === r.level && r.level >= 3)?.level ?? 3;
const pair = all.filter((r) => r.level === level).slice(0, 2);
report.pair = pair.map((r) => r.id);
if (pair.length < 2) { console.log("NO PAIR"); await b.close(); process.exit(1); }

await p.mouse.click(pair[0].x, pair[0].y);
await sl(500);
report.afterClick = await state();
await p.keyboard.down("Shift");
await p.mouse.click(pair[1].x, pair[1].y);
await p.keyboard.up("Shift");
await sl(700);
report.afterShiftClick = await state();
await p.screenshot({ path: `/downloads/${prefix}-1-multi.png` });

report.groupClicked = await clickBar("Group");
await sl(1000);
report.afterGroup = await state();
report.treeAfterGroup = (await rows()).slice(0, 10).map((r) => `${r.level}:${r.text}`);
await p.screenshot({ path: `/downloads/${prefix}-2-grouped.png` });

// Save for real, then reload the deployed page.
const saveAt = await p.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find((x) => /save changes/i.test(x.textContent || ""));
  if (!btn) return null;
  const r = btn.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
});
if (saveAt) await p.mouse.click(saveAt.x, saveAt.y);
await sl(2500);
report.savedLabel = await p.evaluate(() => {
  const el = [...document.querySelectorAll("*")].find((x) => /^(all changes saved|saved)$/i.test((x.textContent || "").trim()) && x.children.length === 0);
  return el ? el.textContent.trim() : null;
});
await p.reload({ waitUntil: "domcontentloaded" });
await sl(6000);
report.afterReloadUrl = await p.evaluate(() => location.href);
await openLayers();
const rowsAfter = await rows();
report.treeAfterReload = rowsAfter.slice(0, 10).map((r) => `${r.level}:${r.text}`);
report.afterReload = await state();
const groupRow = rowsAfter.find((r) => /group/i.test(r.text) && r.level === level);
report.groupRowAfterReload = groupRow ? groupRow.id : null;
if (groupRow) { await p.mouse.click(groupRow.x, groupRow.y); await sl(700); }
report.afterSelectGroup = await state();
await p.screenshot({ path: `/downloads/${prefix}-3-reloaded.png` });

report.ungroupClicked = await clickBar("Ungroup");
await sl(1000);
report.afterUngroup = await state();
report.treeAfterUngroup = (await rows()).slice(0, 10).map((r) => `${r.level}:${r.text}`);
await p.screenshot({ path: `/downloads/${prefix}-4-ungrouped.png` });

console.log(JSON.stringify(report, null, 1));
await b.close();
