/**
 * The streaming and tool-call states, driven by a stub provider registered from the page.
 * Nothing in the app is wired to a model: the stub lives in this file only.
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
const t = await p.evaluate(() => { const el = document.querySelector('[data-testid="chat-toggle"]'); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
await p.mouse.click(t.x, t.y); await sl(600);
await p.evaluate(() => {
  window.__forgeProviders.set({
    id: "stub", label: "Stub", model: "stub-1",
    async stream(req, emit) {
      emit({ type: "tool-start", call: { id: "t1", name: "project_read", input: { projectId: req.context.projectId, selection: req.context.selection } } });
      await new Promise((r) => setTimeout(r, 400));
      emit({ type: "tool-result", id: "t1", result: { nodes: 19, page: req.context.page } });
      for (const word of ["The hero headline ", "is shorter now, ", "and the subline is untouched."]) {
        emit({ type: "text", delta: word });
        await new Promise((r) => setTimeout(r, 260));
      }
      emit({ type: "done" });
    },
  });
});

const box = await p.evaluate(() => { const el = document.querySelector('[data-testid="chat-composer"]'); const r = el.getBoundingClientRect(); return { x: r.left + 20, y: r.top + 14 }; });
await p.mouse.click(box.x, box.y);
await p.keyboard.type("Shorten the hero headline and keep the subline.");
await p.keyboard.press("Enter");
await sl(700);
const out = {};
out.header = await p.evaluate(() => document.querySelector('[data-testid="chat-header"]')?.innerText.replace(/\s+/g, " "));
out.duringStream = await p.evaluate(() => document.querySelector('[data-testid="chat-assistant"]')?.innerText.replace(/\s+/g, " "));
out.sendDisabled = await p.evaluate(() => document.querySelector('[data-testid="chat-send"]')?.hasAttribute("disabled"));
await p.screenshot({ path: "/downloads/chat-3-streaming.png" });
await sl(1800);
out.afterDone = await p.evaluate(() => document.querySelector('[data-testid="chat-assistant"]')?.innerText.replace(/\s+/g, " "));
const card = await p.evaluate(() => { const el = document.querySelector('[data-testid="chat-tool"] button'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + 40, y: r.top + r.height / 2 }; });
if (card) { await p.mouse.click(card.x, card.y); await sl(500); }
out.toolOpen = await p.evaluate(() => document.querySelector('[data-testid="chat-tool"]')?.innerText.replace(/\s+/g, " "));
await p.screenshot({ path: "/downloads/chat-4-tool.png" });
console.log(JSON.stringify(out, null, 1));
await b.close();
