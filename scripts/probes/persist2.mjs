/** The browser's copy deleted: the work must still come back from the server record. */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "https://sdex-studio.vercel.app";
const prefix = process.argv[3] || "pcache";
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
const blocks = () => p.evaluate(() => document.querySelectorAll("[data-forge-id]").length);
const title = () => p.evaluate(() => (document.querySelector('[data-testid="title-project"]')?.innerText || "").trim());

// Two visible changes, saved to the server.
for (let i = 0; i < 2; i++) {
  const pick = await p.evaluate(() => {
    const frame = document.querySelector("[data-preview-body]");
    const el = [...frame.querySelectorAll('[data-forge-type="Text"][data-forge-id]')].filter((e) => !e.querySelector("[data-forge-id]") && (e.innerText || "").trim().length > 2)[0];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 12) };
  });
  if (!pick) break;
  await p.mouse.click(pick.x, pick.y);
  await sl(500);
  await p.keyboard.press("Delete");
  await sl(700);
}
out.titleBefore = await title();
out.blocksAfterEdits = await blocks();
await p.click('[data-testid="save-btn"]');
await sl(2500);
out.statusSaved = await status();

// Wipe the browser's copy of the projects, keeping only the session id, then reload.
out.cleared = await p.evaluate(() => {
  const keys = Object.keys(localStorage).filter((k) => /projects\.v1$|projects\.v1\.ui$/.test(k));
  keys.forEach((k) => localStorage.removeItem(k));
  return keys;
});
await p.reload({ waitUntil: "networkidle2" });
await sl(5000);
out.titleAfterReload = await title();
out.blocksAfterReload = await blocks();
out.statusAfterReload = await status();
await p.screenshot({ path: `/downloads/${prefix}-1-from-server.png` });
console.log(JSON.stringify(out, null, 2));
await b.close();
