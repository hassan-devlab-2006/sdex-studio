/** Per rail destination: open, screenshot, then find the control that actually returns to the editor. */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "https://sdex-studio.vercel.app";
const prefix = process.argv[3] || "rail4";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const labels = ["Projects", "Library", "Characters", "Agents", "Plans", "Settings"];
const out = [];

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

const clickRail = async (p, label) => {
  const at = await p.evaluate((want) => {
    const btn = [...document.querySelectorAll('nav[aria-label="Workspace"] button')].find((x) => (x.getAttribute("title") || "").trim() === want);
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, label);
  if (!at) return false;
  await p.mouse.click(at.x, at.y);
  await sl(1100);
  return true;
};

const clickBy = async (p, testid, re) => {
  const at = await p.evaluate(([tid, src]) => {
    const rx = new RegExp(src, "i");
    const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
    const el = (tid && document.querySelector(`[data-testid="${tid}"]`)) || [...document.querySelectorAll("button")].find((x) => shown(x) && rx.test((x.getAttribute("aria-label") || "").trim()));
    if (!el || !shown(el)) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, label: (el.getAttribute("aria-label") || el.textContent || "").trim() };
  }, [testid, re]);
  if (!at) return null;
  await p.mouse.click(at.x, at.y);
  await sl(1000);
  return at.label;
};

for (const label of labels) {
  const p = await b.newPage();
  await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  if (!(await openEditor(p, base))) { out.push({ label, error: "no editor" }); await p.close(); continue; }
  await sl(2200);
  if (!(await clickRail(p, label))) { out.push({ label, error: "no rail button" }); await p.close(); continue; }
  const opened = await snap(p);
  await p.screenshot({ path: `/downloads/${prefix}-${label.toLowerCase()}.png` });

  const tried = [];
  let backHow = null;
  for (const [testid, re] of [["ws-back", "^$"], ["", `^close ${label.toLowerCase()}$`], ["", "^back to the editor$"]]) {
    const used = await clickBy(p, testid, re);
    if (!used) { tried.push({ control: testid || re, found: false }); continue; }
    const after = await snap(p);
    tried.push({ control: used, returned: after.inEditor, litAfter: after.lit });
    if (after.inEditor) { backHow = { control: used, returned: true }; break; }
  }
  if (!backHow) {
    // last resort: the rail destination again
    const used = (await clickRail(p, label)) ? `rail ${label} (again)` : null;
    const after = await snap(p);
    tried.push({ control: used, returned: after.inEditor, litAfter: after.lit });
    if (after.inEditor) backHow = { control: used, returned: true };
  }
  if (backHow) await p.screenshot({ path: `/downloads/${prefix}-${label.toLowerCase()}-back.png` });
  out.push({ label, opened, backHow, tried });
  await p.close();
}
console.log(JSON.stringify(out, null, 1));
await b.close();
