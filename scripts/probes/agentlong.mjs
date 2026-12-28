/** A long prompt and a long answer in the pane: it must send, answer, and follow the newest line. */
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
out.header = await p.evaluate(() => document.querySelector('[data-testid="chat-header"]')?.innerText.replace(/\n/g, " "));

const longPrompt = `Here is a long brief. ${"The page is a project management tool for small teams. ".repeat(60)} In one word, what kind of product is this?`;
out.promptChars = longPrompt.length;
await click('[data-testid="chat-composer"]');
await p.keyboard.type(longPrompt);
out.composerChars = await p.evaluate(() => document.querySelector('[data-testid="chat-composer"]')?.value.length ?? null);
await click('[data-testid="chat-send"]');
const t0 = Date.now();
let prev = "";
let grew = 0;
for (;;) {
  await sl(500);
  const t = await p.evaluate(() => { const a = [...document.querySelectorAll('[data-testid="chat-assistant"]')]; const el = a[a.length - 1]; return el ? (el.innerText || "").trim() : ""; });
  if (t.length > prev.length) grew++;
  prev = t;
  const busy = await p.evaluate(() => Boolean(document.querySelector('[data-testid="chat-stop"]')));
  if (!busy && t && !/^Thinking…?$/.test(t)) break;
  if (Date.now() - t0 > 60000) break;
}
out.answer = prev.slice(0, 300);
out.answerChars = prev.length;
out.growthSteps = grew;
out.ms = Date.now() - t0;
out.scroll = await p.evaluate(() => {
  const list = document.querySelector('[data-testid="chat-list"]');
  const a = [...document.querySelectorAll('[data-testid="chat-assistant"]')];
  const el = a[a.length - 1];
  const r = el?.getBoundingClientRect();
  const lr = list.getBoundingClientRect();
  return { scrollHeight: list.scrollHeight, clientHeight: list.clientHeight, atBottom: Math.abs(list.scrollHeight - list.clientHeight - list.scrollTop) < 8, lastLineVisible: r ? r.bottom <= lr.bottom + 2 : null };
});
await p.screenshot({ path: "/downloads/agnes-long.png" });
console.log(JSON.stringify(out, null, 1));
await b.close();
