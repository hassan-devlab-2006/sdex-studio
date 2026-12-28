/**
 * The Agnes key, end to end through the product: paste it in the pane, and a real turn streams back.
 * The key is read from a local file at run time and is never written into this file or into the log.
 *
 * Usage: node agentagnes.mjs [base-url]
 */
import fs from "node:fs";
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const keys = fs.readFileSync("/tmp/keys.txt", "utf8").split("\n").map((x) => x.trim()).filter(Boolean);
const agnes = keys.find((k) => k.startsWith("sk-") && k.length > 40);
if (!agnes) {
  console.log("no candidate key");
  process.exit(1);
}

const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 200)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) {
  console.log("NOEDITOR");
  await b.close();
  process.exit(1);
}
await sl(2500);
const out = {};

const toggle = await p.evaluate(() => {
  const el = document.querySelector('[data-testid="chat-toggle"]');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
});
if (toggle) {
  await p.mouse.click(toggle.x, toggle.y);
  await sl(700);
}
out.paneOpen = await p.evaluate(() => Boolean(document.querySelector('[data-testid="agent-chat"]')));
out.keyInLocalStorageBefore = await p.evaluate(() => JSON.stringify(localStorage).includes("sk-"));

// Paste the key the way a person does.
await p.click('[data-testid="chat-key"]');
await p.keyboard.type(agnes, { delay: 2 });
await p.click('[data-testid="chat-key-save"]');
for (let i = 0; i < 40; i++) {
  await sl(500);
  const s = await p.evaluate(() => {
    const head = document.querySelector('[data-testid="chat-header"]');
    const err = document.querySelector('[data-testid="chat-key-error"]');
    return { header: head ? head.innerText.replace(/\n/g, " ") : null, error: err ? err.innerText : null };
  });
  out.connect = s;
  if (s.error || (s.header && /agnes|gemini/i.test(s.header) && !/not connected/i.test(s.header))) break;
}
out.keyInLocalStorageAfter = await p.evaluate(() => JSON.stringify(localStorage).includes("sk-"));

// One real turn.
if (!out.connect.error) {
  await p.click('[data-testid="chat-composer"]');
  await p.keyboard.type("In one short sentence, say what page I am editing.");
  await p.click('[data-testid="chat-send"]');
  for (let i = 0; i < 60; i++) {
    await sl(500);
    const s = await p.evaluate(() => {
      const el = document.querySelector('[data-testid="chat-assistant"]');
      return el ? { text: (el.innerText || "").trim(), streaming: Boolean(el.querySelector("span.animate-pulse")) } : null;
    });
    out.turn = s;
    if (s && s.text && s.text !== "Thinking…" && !s.streaming) break;
    if (s && /did not finish|refused|error|not connected/i.test(s.text)) break;
  }
}
await p.screenshot({ path: "/downloads/agnes-turn.png" });
console.log(JSON.stringify(out, null, 1));
await b.close();
