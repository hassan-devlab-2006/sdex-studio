/**
 * The same hover audit, across the states a person actually passes through: the library's other
 * sections, the quick editor, the versions panel, the export dialog, the guide. Read-only.
 *
 * Usage: node labelstates.mjs [base-url]
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 160)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) {
  console.log("NOEDITOR");
  await b.close();
  process.exit(1);
}
await sl(2500);

const clickTestId = async (id) => {
  const at = await p.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, `[data-testid="${id}"]`);
  if (!at) return false;
  await p.mouse.click(at.x, at.y);
  await sl(600);
  return true;
};
const clickText = async (re) => {
  const at = await p.evaluate((src) => {
    const el = new Function(src)();
    if (!el) return null;
    el.scrollIntoView({ block: "center" });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, `return [...document.querySelectorAll('button,[role="button"],a')].find((e) => ${re}.test((e.innerText || '').trim()) && e.getBoundingClientRect().width > 4)`);
  if (!at) return false;
  await p.mouse.click(at.x, at.y);
  await sl(700);
  return true;
};

const hoverAudit = async () => {
  const targets = await p.evaluate(() => {
    const out = [];
    const seen = new Set();
    for (const el of document.querySelectorAll("button, [role='button'], a[href]")) {
      const r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) continue;
      if (!el.checkVisibility || !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      if (el.closest("[aria-hidden='true'], [inert]")) continue;
      if ((el.innerText || "").trim()) continue;
      if (el.getAttribute("title")) continue;
      const name = el.getAttribute("aria-label") || el.getAttribute("data-testid") || el.className.toString().slice(0, 30);
      if (seen.has(name)) continue;
      seen.add(name);
      out.push({ name, x: r.left + r.width / 2, y: r.top + r.height / 2, tid: el.getAttribute("data-testid") });
    }
    return out;
  });
  const missing = [];
  for (const t of targets.slice(0, 40)) {
    await p.mouse.move(t.x, t.y);
    await sl(120);
    await p.mouse.move(t.x + 1, t.y);
    let text = "";
    for (let i = 0; i < 8; i++) {
      await sl(140);
      text = await p.evaluate(() => {
        const tip = document.querySelector('[role="tooltip"], [data-radix-popper-content-wrapper]');
        return tip ? (tip.textContent || "").trim() : "";
      });
      if (text) break;
    }
    if (!text) missing.push(t.name);
    await p.mouse.move(5, 700);
    await sl(60);
  }
  return { iconOnly: targets.length, missing };
};

const report = {};
report.start = await hoverAudit();

// The library's other sections.
await clickText("/^layers$/i");
report.libraryLayers = await hoverAudit();
await clickText("/^theme$/i");
report.libraryTheme = await hoverAudit();
await clickText("/^insert$/i");

// A block, its quick editor, then the versions panel and the export dialog.
const heading = await p.evaluate(() => {
  const el = [...document.querySelectorAll("[data-forge-id]")].find((e) => {
    const x = e.getBoundingClientRect();
    return e.getAttribute("data-forge-type") === "Heading" && x.width > 120 && x.top > 80 && x.bottom < window.innerHeight - 120;
  });
  if (!el) return null;
  const x = el.getBoundingClientRect();
  return { x: x.left + Math.min(40, x.width / 2), y: x.top + x.height / 2 };
});
if (heading) {
  await p.mouse.click(heading.x, heading.y);
  await sl(500);
  const edit = await p.evaluate(() => {
    const bar = document.querySelector('[data-testid="selection-action-bar"]');
    const btn = bar && [...bar.querySelectorAll("button")].find((x) => /edit/i.test(x.getAttribute("aria-label") || "") || /^edit$/i.test((x.innerText || "").trim()));
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  if (edit) {
    await p.mouse.click(edit.x, edit.y);
    await sl(600);
    report.quickEdit = await hoverAudit();
    await p.keyboard.press("Escape");
    await sl(400);
  }
}
await clickText("/^versions$/i");
report.versions = await hoverAudit();
await p.keyboard.press("Escape");
await sl(400);
await clickText("/^export$/i");
report.exportDialog = await hoverAudit();
await p.keyboard.press("Escape");
await sl(400);
await clickTestId("guide-btn");
report.guide = await hoverAudit();
console.log(JSON.stringify(report, null, 1));
await b.close();
