/** Does a write intent land on the canvas, and does one undo take it back? */
import fs from "node:fs";
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "https://sdex-studio.vercel.app";
const keys = fs.readFileSync("/tmp/keys.txt", "utf8").split("\n").map((x) => x.trim()).filter(Boolean);
const agnes = keys.find((k) => k.startsWith("sk-") && k.length > 40);
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 200)));
p.on("response", async (r) => { if (r.url().includes("/api/v1/agent/chat")) console.log("CHAT", r.status()); });
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);
const out = {};
const click = async (sel) => {
  const at = await p.evaluate((s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
  if (!at) return false;
  await p.mouse.click(at.x, at.y);
  await sl(300);
  return true;
};
const canvasText = () => p.evaluate(() => {
  const c = document.querySelector('[data-canvas], main, #canvas');
  return ((c || document.body).innerText || "").replace(/\s+/g, " ").slice(0, 4000);
});
out.before = await canvasText();
await click('[data-testid="agent-toggle"]');
await sl(500);
await click('[data-testid="chat-key"]');
await p.keyboard.type(agnes, { delay: 2 });
await click('[data-testid="chat-key-save"]');
for (let i = 0; i < 40; i++) { await sl(400); const h = await p.evaluate(() => document.querySelector('[data-testid="chat-header"]')?.innerText || ""); if (!/not connected/i.test(h)) break; }
await click('[data-testid="chat-composer"]');
await p.keyboard.type("Change the main hero heading on this page to exactly: Ship faster with SDEX Studio. Use your tools, then tell me what you changed.");
await click('[data-testid="chat-send"]');
const t0 = Date.now();
for (;;) {
  await sl(500);
  const busy = await p.evaluate(() => Boolean(document.querySelector('[data-testid="chat-stop"]')));
  if (!busy && Date.now() - t0 > 4000) break;
  if (Date.now() - t0 > 110000) break;
}
out.ms = Date.now() - t0;
out.cards = await p.evaluate(() => [...document.querySelectorAll('[data-testid="chat-tool"]')].map((el) => (el.innerText || "").replace(/\s+/g, " ").slice(0, 90)));
out.answer = await p.evaluate(() => { const a = [...document.querySelectorAll('[data-testid="chat-assistant"]')]; const el = a[a.length - 1]; return el ? (el.innerText || "").trim().slice(0, 500) : null; });
out.after = await canvasText();
out.landed = out.after.includes("Ship faster with SDEX Studio");
await p.screenshot({ path: "/downloads/agent-write.png" });
// one undo, one intent
await p.mouse.click(700, 480);
await p.keyboard.down("Control"); await p.keyboard.press("z"); await p.keyboard.up("Control");
await sl(1200);
out.afterUndo = await canvasText();
out.reverted = !out.afterUndo.includes("Ship faster with SDEX Studio") && out.afterUndo.slice(0, 200) === out.before.slice(0, 200);
await p.screenshot({ path: "/downloads/agent-write-undo.png" });
console.log(JSON.stringify(out, null, 1));
await b.close();
