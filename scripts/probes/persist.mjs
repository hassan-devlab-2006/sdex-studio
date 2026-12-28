/** Server persistence: first save creates the record, versions survive a reload, a failed save says so. */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const prefix = process.argv[3] || "persist";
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
const sid = () => p.evaluate(() => {
  const v = Object.keys(localStorage).filter((x) => x.endsWith(".session")).map((x) => localStorage.getItem(x)).find((x) => /^c_/.test(x || ""));
  return v || null;
});
const record = async (id) => {
  const r = await p.evaluate(async (s) => {
    const res = await fetch(`/api/v1/sync?session=${s}`, { cache: "no-store" });
    return res.ok ? await res.json() : { status: res.status };
  }, id);
  return r.session ?? null;
};
const brief = (rec) => rec && ({ rev: rec.rev, projects: rec.projects?.length ?? 0, active: rec.ui?.activeProjectId, versions: (rec.versions ?? []).map((v) => `${v.name} @ ${v.projectId}${v.ast ? " (tree)" : ""}`) });
const activeTitle = () => p.evaluate(() => (document.querySelector('[data-testid="title-project"]')?.innerText || "").trim());
const blocks = () => p.evaluate(() => document.querySelectorAll("[data-forge-id]").length);
const clickVersions = async () => p.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find((e) => /^versions$/i.test((e.innerText || "").trim()));
  if (btn) btn.click();
  return Boolean(btn);
});
const panelText = () => p.evaluate(() => {
  const panel = [...document.querySelectorAll("aside, section, div")].find((e) => /VERSIONS/.test((e.innerText || "").slice(0, 40)) && /Save version/i.test(e.innerText || ""));
  const t = (panel?.innerText || "").replace(/\s+/g, " ");
  return { head: t.slice(0, 160), hasVersion1: /Version 1/.test(t), tail: t.slice(-160) };
});
// Delete one text block inside the ACTIVE canvas only, so the change lands on the project in front.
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
  await sl(500);
  await p.keyboard.press("Delete");
  await sl(800);
  return true;
};

out.session = await sid();
out.activeOnOpen = await activeTitle();
out.recordBeforeSave = brief(await record(out.session));
out.blocksBefore = await blocks();

// A visible change, unsaved.
out.deleted = await deleteOne();
out.blocksAfterDelete = await blocks();
out.statusUnsaved = await status();
await p.screenshot({ path: `/downloads/${prefix}-1-unsaved.png` });

// First save: creates the server record.
await p.click('[data-testid="save-btn"]');
await sl(2500);
out.statusAfterFirstSave = await status();
out.recordAfterFirstSave = brief(await record(out.session));
await p.screenshot({ path: `/downloads/${prefix}-2-saved.png` });

// A version, on the project that is open.
await clickVersions();
await sl(900);
out.versionClicked = await p.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find((e) => /^save version$/i.test((e.innerText || "").trim()));
  if (btn) btn.click();
  return Boolean(btn);
});
await sl(2500);
out.panelAfterVersion = await panelText();
out.recordAfterVersion = brief(await record(out.session));
await p.screenshot({ path: `/downloads/${prefix}-3-version.png` });
await clickVersions();
await sl(600);

// Reload: the same work and the same version must come back from the record.
await p.reload({ waitUntil: "networkidle2" });
await sl(5000);
out.sessionAfterReload = await sid();
out.activeAfterReload = await activeTitle();
out.blocksAfterReload = await blocks();
out.statusAfterReload = await status();
out.recordAfterReload = brief(await record(out.session));
await clickVersions();
await sl(1200);
out.panelAfterReload = await panelText();
await p.screenshot({ path: `/downloads/${prefix}-4-reload.png` });
await clickVersions();
await sl(600);

// A save that cannot reach the server must say so on screen.
await p.setRequestInterception(true);
p.on("request", (req) => {
  if (req.url().includes("/api/v1/sync") && req.method() === "PUT") req.abort();
  else req.continue();
});
out.deleted2 = await deleteOne();
await p.click('[data-testid="save-btn"]');
await sl(3000);
out.statusWhenServerDown = await status();
await p.screenshot({ path: `/downloads/${prefix}-5-failed.png` });

console.log(JSON.stringify(out, null, 2));
await b.close();
