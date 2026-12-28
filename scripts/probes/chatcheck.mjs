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
const t = await p.evaluate(() => { const el = document.querySelector('[data-testid="chat-toggle"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
out.toggleFound = Boolean(t);
if (t) { await p.mouse.click(t.x, t.y); await sl(700); }
out.paneOpen = await p.evaluate(() => Boolean(document.querySelector('[data-testid="agent-chat"]')));
await p.screenshot({ path: "/downloads/chat-1-empty.png" });
const box = await p.evaluate(() => { const el = document.querySelector('[data-testid="chat-composer"]'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + 20, y: r.top + 14 }; });
if (box) { await p.mouse.click(box.x, box.y); await p.keyboard.type("Make the hero headline shorter and keep the subline."); await sl(300); await p.keyboard.press("Enter"); await sl(900); }
out.turns = await p.evaluate(() => ({ user: [...document.querySelectorAll('[data-testid="chat-user"]')].map((e) => e.innerText.trim()), assistant: [...document.querySelectorAll('[data-testid="chat-assistant"]')].map((e) => e.innerText.trim()) }));
await p.screenshot({ path: "/downloads/chat-2-sent.png" });
out.width = await p.evaluate(() => { const el = document.querySelector('[data-testid="agent-chat"]'); return el ? Math.round(el.getBoundingClientRect().width) : null; });
console.log(JSON.stringify(out, null, 1));
await b.close();
