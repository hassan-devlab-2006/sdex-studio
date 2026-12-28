/**
 * The editor with no model, no key and no agent: build a page by hand and save it.
 * Nothing may block, and nothing may nag for a model.
 *
 * Usage: node nokeywalk.mjs [base-url]
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const ctx = await b.createBrowserContext();
const p = await ctx.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 200)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) {
  console.log("NOEDITOR");
  await b.close();
  process.exit(1);
}
await sl(2500);
const out = {};

const clickTestId = async (id, nth = 0) => {
  const at = await p.evaluate(
    (sel, i) => {
      const el = [...document.querySelectorAll(sel)][i];
      if (!el) return null;
      el.scrollIntoView({ block: "center" });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    },
    `[data-testid="${id}"]`,
    nth,
  );
  if (!at) return false;
  await p.mouse.click(at.x, at.y);
  await sl(500);
  return true;
};

// No key anywhere in this browser, and the chat pane is not on screen until it is asked for.
out.keyInStorage = await p.evaluate(() => Object.keys(localStorage).filter((k) => /key|agent/i.test(k)));
out.paneOnLoad = await p.evaluate(() => Boolean(document.querySelector('[data-testid="agent-chat"]')));

// 1. Edit a block's words by hand.
const heading = await p.evaluate(() => {
  const el = [...document.querySelectorAll("[data-forge-id]")].find((e) => {
    const x = e.getBoundingClientRect();
    return e.getAttribute("data-forge-type") === "Heading" && x.width > 120 && x.top > 80 && x.bottom < window.innerHeight - 120;
  });
  if (!el) return null;
  const x = el.getBoundingClientRect();
  return { id: el.getAttribute("data-forge-id"), x: x.left + Math.min(40, x.width / 2), y: x.top + x.height / 2 };
});
out.heading = Boolean(heading);
if (heading) {
  await p.mouse.click(heading.x, heading.y);
  await sl(400);
  const editAt = await p.evaluate(() => {
    const bar = document.querySelector('[data-testid="selection-action-bar"]');
    const btn = bar && [...bar.querySelectorAll("button")].find((x) => /edit/i.test(x.getAttribute("aria-label") || "") || /^edit$/i.test((x.innerText || "").trim()));
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  out.editFound = Boolean(editAt);
  if (editAt) {
    await p.mouse.click(editAt.x, editAt.y);
    await sl(600);
  }
  out.quickEditOpen = await p.evaluate(() => Boolean(document.querySelector('[data-testid="qe-text"]')));
  if (out.quickEditOpen) {
    await p.click('[data-testid="qe-text"]', { clickCount: 3 });
    await p.keyboard.type("Built by hand, no model");
    await sl(300);
    out.textTyped = await p.evaluate((id) => (document.querySelector(`[data-forge-id="${id}"]`)?.innerText || "").includes("Built by hand"), heading.id);
  }
}

// 2. Put a new piece on the page from the panel, the way a manual builder does.
const chip = await p.evaluate(() => {
  const wrap = document.querySelector('[data-testid="library-wrap"]');
  if (!wrap) return null;
  const btn = [...wrap.querySelectorAll("button")].find((x) => /^(text|heading|button|section)$/i.test((x.innerText || "").trim()));
  if (!btn) return null;
  btn.scrollIntoView({ block: "center" });
  const r = btn.getBoundingClientRect();
  return { label: (btn.innerText || "").trim(), x: r.left + r.width / 2, y: r.top + r.height / 2 };
});
out.chip = chip?.label ?? null;
const countBefore = await p.evaluate(() => document.querySelectorAll("[data-forge-id]").length);
if (chip) {
  await p.mouse.click(chip.x, chip.y);
  await sl(900);
}
out.nodesBefore = countBefore;
out.nodesAfterInsert = await p.evaluate(() => document.querySelectorAll("[data-forge-id]").length);

// 3. Save it, by hand, and read what the editor says about the save.
const saveAt = await p.evaluate(() => {
  const el = document.querySelector('[data-testid="save-btn"]') || [...document.querySelectorAll("button")].find((x) => /^save/i.test((x.innerText || "").trim()));
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
});
out.saveFound = Boolean(saveAt);
if (saveAt) {
  await p.mouse.click(saveAt.x, saveAt.y);
  for (let i = 0; i < 24; i++) {
    await sl(500);
    const s = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="save-state"]');
      return el ? { state: el.getAttribute("data-state"), where: el.getAttribute("data-where"), text: (el.innerText || "").trim() } : null;
    });
    out.save = s;
    if (s && s.state !== "saving" && s.state !== "idle") break;
  }
}

// 4. Nothing on screen may ask for a model, a key, an account or money.
out.nags = await p.evaluate(() => {
  const pane = document.querySelector('[data-testid="agent-chat"]');
  const hits = [];
  for (const el of document.querySelectorAll("body *")) {
    if (el.children.length) continue;
    const text = (el.textContent || "").trim();
    if (!text || text.length > 160) continue;
    if (!/api key|connect a model|sign in|log in|upgrade|subscribe|paste a key|add a key/i.test(text)) continue;
    if (pane && pane.contains(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    if (!el.checkVisibility || !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
    if (r.right < 0 || r.left > innerWidth || r.bottom < 0 || r.top > innerHeight) continue;
    if (el.closest("[aria-hidden='true'], [inert]")) continue;
    hits.push(text.slice(0, 90));
  }
  return hits;
});
out.dialogs = await p.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].filter((e) => e.getBoundingClientRect().width > 0).length);

// 5. Undo goes back one step, like it always did.
await p.keyboard.down("Control");
await p.keyboard.press("KeyZ");
await p.keyboard.up("Control");
await sl(700);
out.nodesAfterUndo = await p.evaluate(() => document.querySelectorAll("[data-forge-id]").length);

await p.screenshot({ path: "/downloads/nokey-walk.png" });
console.log(JSON.stringify(out, null, 1));
await b.close();
