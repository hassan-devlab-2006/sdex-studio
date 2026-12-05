/** One real build session through the pane: the brief, the turns, the timing, and what it reports. */
import fs from "node:fs";
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "https://sdex-studio.vercel.app";
const budgetMs = Number(process.argv[3] || 600000);
const keys = fs.readFileSync("/tmp/keys.txt", "utf8").split("\n").map((x) => x.trim()).filter(Boolean);
const agnes = keys.find((k) => k.startsWith("sk-") && k.length > 40);
const BRIEF =
  "Build a project management SaaS platform for small teams. Include a homepage, features page, pricing page, and contact page. Use a clean modern visual style. Make navigation work and ensure the pages are responsive. Do not connect external services.";

const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
const errors = [];
p.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
p.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(2500);

const click = async (sel) => {
  const at = await p.evaluate((s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
  if (!at) return false;
  await p.mouse.click(at.x, at.y);
  await sl(250);
  return true;
};
const busy = () => p.evaluate(() => Boolean(document.querySelector('[data-testid="chat-stop"]')));
const readTurn = () =>
  p.evaluate(() => {
    const cards = [...document.querySelectorAll('[data-testid="chat-tool"]')].map((el) => (el.innerText || "").replace(/\s+/g, " ").trim());
    const notes = [...document.querySelectorAll('[data-testid="chat-note"]')].map((el) => (el.innerText || "").replace(/\s+/g, " ").trim());
    const answers = [...document.querySelectorAll('[data-testid="chat-assistant"]')];
    const answer = answers.length ? (answers[answers.length - 1].innerText || "").trim() : "";
    const label = document.querySelector('[data-testid="doc-label"], [data-testid="chat-header"]')?.innerText ?? "";
    return { cards, notes, answer: answer.slice(0, 900), label: label.slice(0, 120) };
  });

// Start from a new project: the seed project is a template the agent is right not to build in.
const opened = await p.evaluate(() => {
  const rail = [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') || b.textContent || "").trim() === "Projects");
  if (rail) { rail.click(); return true; }
  return false;
});
await sl(600);
const made = await p.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => /New project/i.test(x.textContent || ""));
  if (b) { b.click(); return true; }
  return false;
});
await sl(1500);
// The home overlay stays over the editor after creating a project, so reload onto the new one.
await p.reload({ waitUntil: "domcontentloaded", timeout: 20000 });
await sl(3000);
console.log(JSON.stringify({ openedProjectsPanel: opened, createdProject: made, label: await p.evaluate(() => (document.querySelector('[data-testid="doc-label"]')?.innerText || document.body.innerText.slice(0, 80)).replace(/\s+/g, " ")) }));
await click('[data-testid="agent-toggle"]');
await sl(500);
await click('[data-testid="chat-key"]');
await p.keyboard.type(agnes, { delay: 2 });
await click('[data-testid="chat-key-save"]');
for (let i = 0; i < 40; i++) { await sl(400); const h = await p.evaluate(() => document.querySelector('[data-testid="chat-header"]')?.innerText || ""); if (!/not connected/i.test(h)) break; }

const t0 = Date.now();
const turns = [];
let message = BRIEF;
for (let turn = 1; turn <= 12 && Date.now() - t0 < budgetMs; turn++) {
  await click('[data-testid="chat-composer"]');
  await p.keyboard.type(message);
  await click('[data-testid="chat-send"]');
  const started = Date.now();
  let cardsBefore = (await readTurn()).cards.length;
  for (;;) {
    await sl(1000);
    if (!(await busy())) break;
    if (Date.now() - started > 240000) break;
  }
  const seen = await readTurn();
  const wrote = seen.cards.slice(cardsBefore).some((c) => /^(Edit content|Set style|Insert component|Add section|Add a block|Create page|Rename a page|Delete|Duplicate|Move|Show page)/i.test(c));
  turns.push({ turn, ms: Date.now() - started, cards: seen.cards.slice(cardsBefore), notes: seen.notes.length, answer: seen.answer, wrote });
  await p.screenshot({ path: `/downloads/build-turn-${turn}.png` });
  console.log(JSON.stringify({ turn, ms: Date.now() - started, newCards: seen.cards.length - cardsBefore, wrote, notes: seen.notes.length }));
  if (!wrote) break;
  message = "Continue. Use your tools to do the next piece, then say what you did.";
}

const total = Date.now() - t0;
const final = await readTurn();
const doc = await p.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 2500));
await p.screenshot({ path: "/downloads/build-final.png" });
console.log(JSON.stringify({ totalMs: total, turns: turns.length, reports: final.notes, errors: errors.slice(0, 8), label: final.label }, null, 1));
console.log("ANSWER-LAST:", final.answer.slice(0, 600));
console.log("DOC:", doc.slice(0, 1200));
fs.writeFileSync("/tmp/build-session.json", JSON.stringify({ total, turns, final, errors }, null, 1));
await b.close();
