/** Rail destinations on the deployed build: what opens, what the rail marks current, and the exact control that gets you back. */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "https://sdex-studio.vercel.app";
const prefix = process.argv[3] || "rail5";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });

const dests = [
  { label: "Projects", back: 'button[aria-label="Close projects"]' },
  { label: "Library", back: 'button[aria-label="Close library"]' },
  { label: "Characters", back: 'button[aria-label="Close library"]' },
  { label: "Agents", back: '[data-testid="ws-back"]' },
  { label: "Plans", back: 'button[aria-label="Close pricing"]' },
  { label: "Settings", back: '[data-testid="ws-back"]' },
];

const snap = (p) =>
  p.evaluate(() => {
    const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(el).visibility !== "hidden"; };
    const nav = document.querySelector('nav[aria-label="Workspace"]');
    const lit = nav ? [...nav.querySelectorAll("button")].filter((x) => x.getAttribute("aria-current") === "page").map((x) => (x.getAttribute("title") || "").trim()) : [];
    const screens = [...document.querySelectorAll('section[role="dialog"]')].filter(shown).map((e) => e.getAttribute("aria-label") || "?");
    const leftPanels = [...document.querySelectorAll("aside")].filter(shown).map((e) => e.getAttribute("aria-label") || "?").filter((l) => /^(projects|library)$/i.test(l));
    const canvas = document.querySelector("[data-preview-body]");
    return { lit, screens, leftPanels, inEditor: Boolean(canvas) && screens.length === 0 && leftPanels.length === 0 && lit.length === 0 };
  });

const clickSel = async (p, sel) => {
  const at = await p.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 2) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, sel);
  if (!at) return false;
  await p.mouse.click(at.x, at.y);
  await sl(900);
  return true;
};

const clickRail = async (p, label) => {
  const at = await p.evaluate((want) => {
    const btn = [...document.querySelectorAll('nav[aria-label="Workspace"] button')].find((x) => (x.getAttribute("title") || "").trim() === want);
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, label);
  if (!at) return false;
  await p.mouse.click(at.x, at.y);
  await sl(1000);
  return true;
};

const out = [];
for (const d of dests) {
  const p = await b.newPage();
  await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  if (!(await openEditor(p, base))) { out.push({ label: d.label, error: "no editor" }); await p.close(); continue; }
  await sl(2200);
  const before = await snap(p);
  await clickRail(p, d.label);
  const opened = await snap(p);
  await p.screenshot({ path: `/downloads/${prefix}-${d.label.toLowerCase()}.png` });

  const clickedBack = await clickSel(p, d.back);
  const afterBack = await snap(p);
  if (afterBack.inEditor) await p.screenshot({ path: `/downloads/${prefix}-${d.label.toLowerCase()}-back.png` });

  // Second route: the rail destination itself toggles off.
  let toggle = null;
  if (afterBack.inEditor) {
    await clickRail(p, d.label);
    const reopened = await snap(p);
    await clickRail(p, d.label);
    const toggledOff = await snap(p);
    toggle = { reopened: !reopened.inEditor, closedByRailAgain: toggledOff.inEditor };
  }
  out.push({
    label: d.label,
    before: before.lit,
    opened: { screens: opened.screens, leftPanels: opened.leftPanels, lit: opened.lit, leftEditor: !opened.inEditor },
    back: { control: d.back, clicked: clickedBack, litAfter: afterBack.lit, screensAfter: afterBack.screens, panelsAfter: afterBack.leftPanels, inEditor: afterBack.inEditor },
    toggle,
  });
  await p.close();
}
console.log(JSON.stringify(out, null, 1));
await b.close();
