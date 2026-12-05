/** Captures the drop indicator as it was before the insertion line, for the before/after pair. */
import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
await openEditor(p, process.argv[2] || 'http://localhost:3100');
await sl(2500);
const point = await p.evaluate(() => {
  const els = [...document.querySelectorAll('[data-forge-id]')];
  const find = (t, txt) => els.find((e) => e.getAttribute('data-forge-type') === t && (e.innerText || '').trim() === txt && e.getBoundingClientRect().width > 0);
  const a = find('Text', 'Claude'), c = find('Text', 'New chat');
  if (!a || !c) return null;
  const ra = a.getBoundingClientRect();
  return { id: a.getAttribute('data-forge-id'), target: c.getAttribute('data-forge-id'), ax: ra.left + ra.width / 2, ay: ra.top + ra.height / 2 };
});
if (!point) { console.log('NOBLOCKS'); await b.close(); process.exit(1); }
await p.mouse.click(point.ax, point.ay);
await sl(400);
// Hover the bottom edge, where the old indicator drew its bottom line.
await p.evaluate(({ id: sourceId, target: targetId }) => {
  const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id) || null;
  const source = byId(sourceId), target = byId(targetId);
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  fire(source, 'dragstart');
  const r = target.getBoundingClientRect();
  fire(target, 'dragover', { clientX: r.left + r.width / 2, clientY: r.top + r.height - 3 });
}, point);
await sl(200);
const box = await p.evaluate(({ target }) => {
  const el = [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === target);
  const r = el.getBoundingClientRect();
  return { x: Math.max(0, r.left - 60), y: Math.max(0, r.top - 40), width: r.width + 120, height: r.height + 80 };
}, point);
await p.screenshot({ path: '/downloads/insert-line-before.png', clip: box });
console.log('BEFORE SHOT OK');
await b.close();
