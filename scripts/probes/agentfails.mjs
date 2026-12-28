/**
 * The failure paths, in the pane, with Agnes: a 429, a 500, the network going away mid-stream, a key
 * that is refused, and a long prompt answered at length with the list scrolling.
 *
 * Every one of them must end in a plain sentence in the pane: never a silent hang, never a fake success.
 *
 * Usage: node agentfails.mjs [base-url]
 */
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

let mode = "pass";
await p.setRequestInterception(true);
p.on("request", (req) => {
  const url = req.url();
  if (!url.includes("/api/v1/agent/chat")) return void req.continue();
  if (mode === "429") return void req.respond({ status: 429, contentType: "application/json", body: JSON.stringify({ error: "too many turns, wait a minute" }) });
  if (mode === "500") return void req.respond({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "the provider refused this turn (500)" }) });
  if (mode === "drop") return void req.abort("failed");
  return void req.continue();
});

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
const lastAssistant = () => p.evaluate(() => { const a = [...document.querySelectorAll('[data-testid="chat-assistant"]')]; const el = a[a.length - 1]; return el ? (el.innerText || "").trim() : null; });
const streaming = () => p.evaluate(() => Boolean(document.querySelector('[data-testid="chat-assistant"] span.animate-pulse')));

// Connect once, with the real key.
await click('[data-testid="agent-toggle"]');
await sl(500);
await click('[data-testid="chat-key"]');
await p.keyboard.type(agnes, { delay: 2 });
await click('[data-testid="chat-key-save"]');
for (let i = 0; i < 40; i++) { await sl(400); const h = await p.evaluate(() => document.querySelector('[data-testid="chat-header"]')?.innerText || ""); if (!/not connected/i.test(h)) break; }

const ask = async (text, waitMs = 25000) => {
  await click('[data-testid="chat-composer"]');
  await p.keyboard.type(text);
  await click('[data-testid="chat-send"]');
  const start = Date.now();
  for (;;) {
    await sl(300);
    const t = await lastAssistant();
    const s = await streaming();
    const busy = await p.evaluate(() => Boolean(document.querySelector('[data-testid="chat-stop"]')));
    if (!s && !busy && t && !/^Thinking…?$/.test(t) && Date.now() - start > 1200) return { text: t, ms: Date.now() - start };
    if (Date.now() - start > waitMs) return { text: t, ms: Date.now() - start, timedOut: true };
  }
};

for (const m of ["429", "500", "drop"]) {
  mode = m;
  out[m] = await ask("Say hello.", 15000);
  await sl(400);
}
mode = "pass";

// A key that is refused, and then the real one again.
await click('[data-testid="chat-key-forget"]');
await sl(600);
await click('[data-testid="chat-key"]');
await p.keyboard.type("sk-thisisnotarealkey000000000000000000000", { delay: 2 });
await click('[data-testid="chat-key-save"]');
await sl(3000);
out.badKey = await p.evaluate(() => ({
  error: document.querySelector('[data-testid="chat-key-error"]')?.innerText ?? null,
  header: document.querySelector('[data-testid="chat-header"]')?.innerText.replace(/\n/g, " "),
}));

// The real key back, then a long prompt and a long answer, and whether the list follows it.
await click('[data-testid="chat-key"]');
await p.keyboard.type(agnes, { delay: 2 });
await click('[data-testid="chat-key-save"]');
for (let i = 0; i < 40; i++) { await sl(400); const h = await p.evaluate(() => document.querySelector('[data-testid="chat-header"]')?.innerText || ""); if (!/not connected/i.test(h)) break; }
const longPrompt = `Here is a long brief. ${"The page is a project management tool for small teams. ".repeat(60)} In one word, what kind of product is this?`;
out.longPromptChars = longPrompt.length;
out.long = await ask(longPrompt, 45000);
out.scroll = await p.evaluate(() => {
  const list = document.querySelector('[data-testid="chat-list"]');
  if (!list) return null;
  const a = [...document.querySelectorAll('[data-testid="chat-assistant"]')];
  const el = a[a.length - 1];
  const r = el?.getBoundingClientRect();
  const lr = list.getBoundingClientRect();
  return { scrollHeight: list.scrollHeight, clientHeight: list.clientHeight, atBottom: Math.abs(list.scrollHeight - list.clientHeight - list.scrollTop) < 8, lastVisible: r ? r.bottom <= lr.bottom + 2 && r.top >= lr.top - 2 : null };
});
await p.screenshot({ path: "/downloads/agnes-fails.png" });
console.log(JSON.stringify(out, null, 1));
await b.close();
