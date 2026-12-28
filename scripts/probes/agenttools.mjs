/** Does Agnes actually call the editor's read tools, and does the pane show the calls? */
import fs from "node:fs";
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const keys = fs.readFileSync("/tmp/keys.txt", "utf8").split("\n").map((x) => x.trim()).filter(Boolean);
const agnes = keys.find((k) => k.startsWith("sk-") && k.length > 40);
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 200)));
p.on("response", async (r) => { if (r.url().includes("/api/v1/agent/chat")) console.log("CHAT", r.status(), (await r.text().catch(() => "")).slice(0, 400).replace(/\n/g, " | ")); });
p.on("console", (m) => { const t = m.text(); if (/error|Error|fail/.test(t)) console.log("CONSOLE", t.slice(0, 200)); });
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
await click('[data-testid="agent-toggle"]');
await sl(500);
await click('[data-testid="chat-key"]');
await p.keyboard.type(agnes, { delay: 2 });
await click('[data-testid="chat-key-save"]');
for (let i = 0; i < 40; i++) { await sl(400); const h = await p.evaluate(() => document.querySelector('[data-testid="chat-header"]')?.innerText || ""); if (!/not connected/i.test(h)) break; }
await click('[data-testid="chat-composer"]');
await p.keyboard.type("Use your tools to list the sections on this page, then tell me how many blocks the page has.");
await click('[data-testid="chat-send"]');
const t0 = Date.now();
for (;;) {
  await sl(500);
  const busy = await p.evaluate(() => Boolean(document.querySelector('[data-testid="chat-stop"]')));
  if (!busy && Date.now() - t0 > 3000) break;
  if (Date.now() - t0 > 90000) break;
}
out.cards = await p.evaluate(() => [...document.querySelectorAll('[data-testid="chat-tool"]')].map((el) => (el.innerText || "").replace(/\s+/g, " ").slice(0, 80)));
out.answer = await p.evaluate(() => { const a = [...document.querySelectorAll('[data-testid="chat-assistant"]')]; const el = a[a.length - 1]; return el ? (el.innerText || "").trim().slice(0, 600) : null; });
out.paneText = await p.evaluate(() => (document.querySelector('[data-testid="chat-list"]')?.innerText || "").slice(-600));
out.ms = Date.now() - t0;
await p.screenshot({ path: "/downloads/agnes-tools.png" });
console.log(JSON.stringify(out, null, 1));
await b.close();
