/** The two fixes: the agent names the selected block, and a turn can be stopped mid-stream. */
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
  await sl(350);
  return true;
};
const last = () => p.evaluate(() => { const a = [...document.querySelectorAll('[data-testid="chat-assistant"]')]; const el = a[a.length - 1]; return el ? (el.innerText || "").trim() : null; });
const streaming = () => p.evaluate(() => Boolean(document.querySelector('[data-testid="chat-assistant"] span.animate-pulse')));

await click('[data-testid="agent-toggle"]');
await sl(500);
await click('[data-testid="chat-key"]');
await p.keyboard.type(agnes, { delay: 2 });
await click('[data-testid="chat-key-save"]');
for (let i = 0; i < 40; i++) { await sl(400); const h = await p.evaluate(() => document.querySelector('[data-testid="chat-header"]')?.innerText || ""); if (!/not connected/i.test(h)) break; }

// 1. The selection, named.
const heading = await p.evaluate(() => {
  const el = [...document.querySelectorAll("[data-forge-id]")].find((e) => { const r = e.getBoundingClientRect(); return e.getAttribute("data-forge-type") === "Heading" && r.width > 100 && r.top > 80 && r.bottom < innerHeight - 120; });
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + Math.min(40, r.width / 2), y: r.top + r.height / 2, text: (el.innerText || "").trim() };
});
out.selected = heading?.text;
if (heading) { await p.mouse.click(heading.x, heading.y); await sl(400); }
await click('[data-testid="chat-composer"]');
await p.keyboard.type("In one short sentence, what block do I have selected right now?");
await click('[data-testid="chat-send"]');
for (let i = 0; i < 60; i++) { await sl(400); const t = await last(); if (t && !(await streaming()) && !/^Thinking…?$/.test(t)) break; }
out.namesSelection = await last();

// 2. Stop mid-stream.
await click('[data-testid="chat-composer"]');
await p.keyboard.type("Write a long paragraph about typography, at least 150 words.");
await click('[data-testid="chat-send"]');
let sawStop = false;
for (let i = 0; i < 40; i++) { await sl(250); if (await streaming()) { sawStop = true; break; } }
out.stopButtonWhileStreaming = await p.evaluate(() => Boolean(document.querySelector('[data-testid="chat-stop"]')));
const partial = await last();
await click('[data-testid="chat-stop"]');
await sl(1200);
out.afterStop = await p.evaluate(() => ({
  stopped: Boolean(document.querySelector('[data-testid="chat-stopped"]')),
  text: (() => { const a = [...document.querySelectorAll('[data-testid="chat-assistant"]')]; const el = a[a.length - 1]; return el ? (el.innerText || "").trim().slice(0, 120) : null; })(),
  stillStreaming: Boolean(document.querySelector('[data-testid="chat-assistant"] span.animate-pulse')),
  paneOpen: Boolean(document.querySelector('[data-testid="agent-chat"]')),
  sendBack: Boolean(document.querySelector('[data-testid="chat-send"]')),
}));
out.partialWasShort = partial ? partial.length : null;

// 3. Escape during a turn stops it and leaves the pane open.
await click('[data-testid="chat-composer"]');
await p.keyboard.type("Write another long paragraph, this time about colour.");
await click('[data-testid="chat-send"]');
for (let i = 0; i < 40; i++) { await sl(250); if (await streaming()) break; }
await p.keyboard.press("Escape");
await sl(1200);
out.afterEscapeMidStream = await p.evaluate(() => ({
  paneOpen: Boolean(document.querySelector('[data-testid="agent-chat"]')),
  stopped: Boolean(document.querySelector('[data-testid="chat-stopped"]')),
  stillStreaming: Boolean(document.querySelector('[data-testid="chat-assistant"] span.animate-pulse')),
}));
await p.screenshot({ path: "/downloads/agnes-stop.png" });
console.log(JSON.stringify(out, null, 1));
await b.close();
