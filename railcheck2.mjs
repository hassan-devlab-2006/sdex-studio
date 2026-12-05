/** Every rail destination on the deployed build: what opened, what the rail lit, how you get back. */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "https://sdex-studio.vercel.app";
const prefix = process.argv[3] || "rail3";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const labels = ["Projects", "Library", "Characters", "Agents", "Plans", "Settings"];
const out = [];

const snap = (p) =>
  p.evaluate(() => {
    const rect = (el) => { const r = el.getBoundingClientRect(); return { l: Math.round(r.left), t: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }; };
    const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(el).visibility !== "hidden"; };
    const nav = document.querySelector('nav[aria-label="Workspace"]');
    const lit = nav ? [...nav.querySelectorAll("button")].filter((x) => x.getAttribute("aria-current") === "page").map((x) => (x.getAttribute("title") || "").trim()) : [];
    const rail = nav ? rect(nav) : null;
    // fixed elements have offsetParent === null, so measure instead
    const screens = [...document.querySelectorAll('section[role="dialog"], [role="dialog"]')].filter(shown).map((e) => ({ label: e.getAttribute("aria-label") || e.getAttribute("data-testid") || "?", ...rect(e) }));
    const panels = [...document.querySelectorAll("aside")].filter(shown).map((e) => ({ label: e.getAttribute("aria-label") || "?", ...rect(e) }));
    const canvas = document.querySelector("[data-preview-body]");
    const back = [...document.querySelectorAll("button")].filter((x) => shown(x)).map((x) => (x.getAttribute("aria-label") || x.textContent || "").trim()).filter((t) => /back|close|done/i.test(t));
    return { lit, rail, screens, panels, canvas: canvas ? rect(canvas) : null, back };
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

for (const label of labels) {
  const p = await b.newPage();
  await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  if (!(await openEditor(p, base))) { out.push({ label, error: "no editor" }); await p.close(); continue; }
  await sl(2200);
  if (!(await clickRail(p, label))) { out.push({ label, error: "no rail button" }); await p.close(); continue; }
  const opened = await snap(p);
  await p.screenshot({ path: `/downloads/${prefix}-${label.toLowerCase()}.png` });

  // How you get back: the screen's own Back to editor, else the panel's own close, else the rail again.
  let backHow = null;
  const findBack = async (kind) =>
    p.evaluate((k) => {
      const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 2 && r.height > 2; };
      let el = null;
      if (k === "back") el = document.querySelector('[data-testid="ws-back"]') || [...document.querySelectorAll("button")].find((x) => /back to (the )?editor/i.test((x.getAttribute("aria-label") || "") + " " + (x.textContent || "")));
      if (k === "panelclose") el = document.querySelector('[data-testid="panel-close"]') || [...document.querySelectorAll("button")].find((x) => /^(close|close panel)$/i.test((x.getAttribute("aria-label") || "").trim()));
      if (!el || !shown(el)) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, label: (el.getAttribute("aria-label") || el.textContent || "").trim() };
    }, kind);

  for (const kind of ["back", "panelclose"]) {
    const t = await findBack(kind);
    if (!t) continue;
    await p.mouse.click(t.x, t.y);
    await sl(900);
    const after = await snap(p);
    const returned = Boolean(after.canvas) && after.screens.length === 0 && after.lit.length === 0;
    backHow = { kind, control: t.label, litAfter: after.lit, screensAfter: after.screens.length, returnedToEditor: returned };
    break;
  }
  if (!backHow) {
    // fall back: click the same rail destination again
    await clickRail(p, label);
    const after = await snap(p);
    backHow = { kind: "rail-toggle", control: label, litAfter: after.lit, screensAfter: after.screens.length, returnedToEditor: Boolean(after.canvas) && after.screens.length === 0 && after.lit.length === 0 };
  }
  await p.screenshot({ path: `/downloads/${prefix}-${label.toLowerCase()}-back.png` });
  out.push({ label, opened, backHow });
  await p.close();
}
console.log(JSON.stringify(out, null, 1));
await b.close();
