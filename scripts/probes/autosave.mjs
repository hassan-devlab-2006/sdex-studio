/** Autosave: debounced, on by default, visible toggle, and it never overwrites a newer revision. */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const prefix = process.argv[3] || "auto";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 200)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);

const out = { base };
const status = () => p.evaluate(() => {
  const el = document.querySelector('[data-testid="save-state"]');
  return { text: (el?.innerText || "").trim(), state: el?.getAttribute("data-state"), where: el?.getAttribute("data-where") };
});
const sid = () => p.evaluate(() => Object.keys(localStorage).filter((k) => k.endsWith(".session")).map((k) => localStorage.getItem(k)).find((v) => /^c_/.test(v || "")) || null);
const rec = async (id) => {
  const r = await p.evaluate(async (s) => { const res = await fetch(`/api/v1/sync?session=${s}`, { cache: "no-store" }); return res.ok ? await res.json() : null; }, id);
  return r?.session ?? null;
};
const toggle = () => p.evaluate(() => {
  const el = document.querySelector('[data-testid="autosave-toggle"]');
  return el ? { present: true, pressed: el.getAttribute("aria-pressed"), text: (el.innerText || "").trim() } : { present: false };
});
const deleteOne = async () => {
  const pick = await p.evaluate(() => {
    const frame = document.querySelector("[data-preview-body]");
    const el = [...frame.querySelectorAll('[data-forge-type="Text"][data-forge-id]')].filter((e) => !e.querySelector("[data-forge-id]") && (e.innerText || "").trim().length > 2)[0];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 12) };
  });
  if (!pick) return false;
  await p.mouse.click(pick.x, pick.y);
  await sl(400);
  await p.keyboard.press("Delete");
  await sl(300);
  return true;
};
const clickToggle = async () => {
  const box = await p.evaluate(() => {
    const el = document.querySelector('[data-testid="autosave-toggle"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  if (!box) return false;
  await p.mouse.click(box.x, box.y);
  return true;
};

out.session = await sid();
out.toggleOnOpen = await toggle();

// A change with no Save press: it saves itself.
out.deleted1 = await deleteOne();
out.statusRightAfterEdit = await status();
await sl(3200);
out.statusAfterAutosave = await status();
out.recordAfterAutosave = (() => null)();
const r1 = await rec(out.session);
out.recordAfterAutosave = { rev: r1?.rev, blocks: null };
await p.screenshot({ path: `/downloads/${prefix}-1-autosaved.png` });

// Off: a change stays unsaved.
out.toggleClickedOff = await clickToggle();
await sl(400);
out.toggleAfterOff = await toggle();
out.deleted2 = await deleteOne();
await sl(3200);
out.statusWithAutosaveOff = await status();
const r2 = await rec(out.session);
out.revWithAutosaveOff = r2?.rev;
await p.screenshot({ path: `/downloads/${prefix}-2-off.png` });

// Back on: the pending change saves itself.
out.toggleClickedOn = await clickToggle();
await sl(3200);
out.statusAfterBackOn = await status();
const r3 = await rec(out.session);
out.revAfterBackOn = r3?.rev;

// Another tab saves first; this tab must be refused, not silently overwrite it.
out.bumped = await p.evaluate(async (s) => {
  const res = await fetch(`/api/v1/sync?session=${s}`, { cache: "no-store" });
  const rec = (await res.json()).session;
  const put = await fetch("/api/v1/sync", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ session: s, projects: rec.projects, ui: rec.ui, rev: rec.rev }),
  });
  return { status: put.status, rev: (await put.json()).rev };
}, out.session);
out.deleted3 = await deleteOne();
await sl(3500);
out.statusAfterStaleSave = await status();
const r4 = await rec(out.session);
out.recordAfterStaleSave = { rev: r4?.rev };
await p.screenshot({ path: `/downloads/${prefix}-3-conflict.png` });

console.log(JSON.stringify(out, null, 2));
await b.close();
