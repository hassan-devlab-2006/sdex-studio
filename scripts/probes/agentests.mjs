/**
 * Agnes as the product provider: a real conversation, a turn that depends on the earlier one, a turn
 * that depends on the selection, streaming as it arrives, and what the pane does with no key.
 *
 * Usage: node agentests.mjs [base-url]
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
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);
const out = {};

const click = async (sel) => {
  const at = await p.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, sel);
  if (!at) return false;
  await p.mouse.click(at.x, at.y);
  await sl(400);
  return true;
};
const lastAssistant = () =>
  p.evaluate(() => {
    const all = [...document.querySelectorAll('[data-testid="chat-assistant"]')];
    const el = all[all.length - 1];
    return el ? (el.innerText || "").trim() : null;
  });
const ask = async (text, waitMs = 45000) => {
  await click('[data-testid="chat-composer"]');
  await p.keyboard.type(text);
  await click('[data-testid="chat-send"]');
  const seen = [];
  const start = Date.now();
  for (;;) {
    await sl(400);
    const t = await lastAssistant();
    if (t && (!seen.length || t.length !== seen[seen.length - 1])) seen.push(t.length);
    const streaming = await p.evaluate(() => Boolean(document.querySelector('[data-testid="chat-assistant"] span.animate-pulse')));
    if (!streaming && t && !/^Thinking…?$/.test(t) && Date.now() - start > 1500) break;
    if (Date.now() - start > waitMs) break;
  }
  return { text: await lastAssistant(), grewInSteps: seen.length, steps: seen.slice(0, 12) };
};

// The way in.
await click('[data-testid="agent-toggle"]');
await sl(600);
await click('[data-testid="chat-key"]');
await p.keyboard.type(agnes, { delay: 2 });
await click('[data-testid="chat-key-save"]');
for (let i = 0; i < 40; i++) {
  await sl(500);
  const head = await p.evaluate(() => document.querySelector('[data-testid="chat-header"]')?.innerText.replace(/\n/g, " "));
  if (head && !/not connected/i.test(head)) break;
}
out.header = await p.evaluate(() => document.querySelector('[data-testid="chat-header"]')?.innerText.replace(/\n/g, " "));

// 1. A turn, then a follow-up that depends on it.
out.turn1 = await ask("Remember this: my page is about a coffee roastery in Cairo. Say ok.");
out.turn2 = await ask("What did I say the page is about? Answer in one short sentence.");

// 2. A turn that depends on the selection.
const pick = async (type) => {
  const at = await p.evaluate((t) => {
    const el = [...document.querySelectorAll("[data-forge-id]")].find((e) => {
      const r = e.getBoundingClientRect();
      return e.getAttribute("data-forge-type") === t && r.width > 100 && r.top > 80 && r.bottom < innerHeight - 120;
    });
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + Math.min(40, r.width / 2), y: r.top + r.height / 2, text: (el.innerText || "").trim().slice(0, 40) };
  }, type);
  if (!at) return null;
  await p.mouse.click(at.x, at.y);
  await sl(500);
  return at.text;
};
out.selectedHeading = await pick("Heading");
out.turn3 = await ask("In one short sentence, what block do I have selected right now?");
out.selectedButton = await pick("Button");
out.turn4 = await ask("And now? One short sentence.");

// 3. Is there any way to stop a turn in flight?
out.stopControl = await p.evaluate(() => {
  const pane = document.querySelector('[data-testid="agent-chat"]');
  if (!pane) return "no pane";
  const labels = [...pane.querySelectorAll("button")].map((x) => (x.getAttribute("aria-label") || x.innerText || "").trim()).filter(Boolean);
  return labels.filter((x) => /stop|cancel|abort/i.test(x));
});

// 4. Forget the key, and what the pane does afterwards.
await click('[data-testid="chat-key-forget"]');
await sl(800);
out.afterForget = await p.evaluate(() => ({
  header: document.querySelector('[data-testid="chat-header"]')?.innerText.replace(/\n/g, " "),
  connectBlock: Boolean(document.querySelector('[data-testid="chat-connect"]')),
}));
out.keyStillInStorage = await p.evaluate(() => JSON.stringify(localStorage).includes("sk-"));
await p.screenshot({ path: "/downloads/agnes-tests.png" });
console.log(JSON.stringify(out, null, 1));
await b.close();
