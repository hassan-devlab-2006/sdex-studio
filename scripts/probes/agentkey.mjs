/**
 * The model key path, with no real key: the field, the provider's own refusal, and the plain
 * "not connected" state. Nothing here creates a key or spends anything.
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 200)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);
const out = {};
const t = await p.evaluate(() => { const el = document.querySelector('[data-testid="chat-toggle"]'); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
await p.mouse.click(t.x, t.y); await sl(900);
out.connectShown = await p.evaluate(() => Boolean(document.querySelector('[data-testid="chat-connect"]')));
out.headerBefore = await p.evaluate(() => document.querySelector('[data-testid="chat-header"]')?.innerText.replace(/\s+/g, " "));

// A key-shaped string that is not a key: the provider itself must be the one that refuses it.
const fake = "AIza" + "B".repeat(35);
const field = await p.evaluate(() => { const el = document.querySelector('[data-testid="chat-key"]'); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
await p.mouse.click(field.x, field.y);
await p.keyboard.type(fake, { delay: 8 });
await sl(300);
await p.click('[data-testid="chat-key-save"]');
await sl(4000);
out.keyError = await p.evaluate(() => document.querySelector('[data-testid="chat-key-error"]')?.innerText || null);
out.stillUnconnected = await p.evaluate(() => !document.querySelector('[data-testid="chat-key-forget"]'));
out.fakeInBrowserStorage = await p.evaluate((k) => JSON.stringify(localStorage).includes(k.slice(0, 12)), fake);
await p.screenshot({ path: "/downloads/agent-1-key-error.png" });

// And the route itself, with no key stored: a plain refusal, not a fake answer.
out.chatRoute = await p.evaluate(async () => {
  const session = Object.keys(localStorage).filter((k) => k.endsWith(".session")).map((k) => localStorage.getItem(k)).find((v) => /^c_/.test(v || ""));
  const res = await fetch("/api/v1/agent/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ session, messages: [{ role: "user", text: "hi" }] }) });
  return { status: res.status, body: (await res.text()).slice(0, 160) };
});
out.statusRoute = await p.evaluate(async () => {
  const session = Object.keys(localStorage).filter((k) => k.endsWith(".session")).map((k) => localStorage.getItem(k)).find((v) => /^c_/.test(v || ""));
  const res = await fetch(`/api/v1/agent/key?session=${session}`);
  return await res.json();
});
console.log(JSON.stringify(out, null, 1));
await b.close();
