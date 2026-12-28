/**
 * The insertion line has to track the cursor, not snap between zones.
 *
 * Drags a block across ten heights of one target and records where the line sits at each one, then
 * drops to prove the gesture still lands. Also captures the line mid-drag for the report.
 *
 * Usage: node insertline.mjs [url]
 */
import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.argv[2] || process.env.FORGE_URL || 'http://localhost:3100';
const b = await pptr.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, url))) { console.log('NOEDITOR'); await b.close(); process.exit(1); }
await sl(2500);

const signature = () => p.evaluate(() => [...document.querySelectorAll('[data-forge-id]')].slice(0, 20).map((e) => `${e.getAttribute('data-forge-type')}:${(e.innerText || '').trim().slice(0, 10)}`));
const before = await signature();

const point = await p.evaluate(() => {
  const els = [...document.querySelectorAll('[data-forge-id]')];
  const find = (t, txt) => els.find((e) => e.getAttribute('data-forge-type') === t && (e.innerText || '').trim() === txt && e.getBoundingClientRect().width > 0);
  const a = find('Text', 'Claude');
  const c = find('Text', 'New chat');
  if (!a || !c) return null;
  const ra = a.getBoundingClientRect();
  return { id: a.getAttribute('data-forge-id'), target: c.getAttribute('data-forge-id'), ax: ra.left + ra.width / 2, ay: ra.top + ra.height / 2 };
});
if (!point) { console.log('NOBLOCKS'); await b.close(); process.exit(1); }
await p.mouse.click(point.ax, point.ay);
await sl(400);

const run = await p.evaluate(async ({ id: sourceId, target: targetId }) => {
  const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id) || null;
  const source = byId(sourceId);
  const target = byId(targetId);
  if (!source || !target) return { error: 'missing element' };
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  const line = () => document.querySelector('[data-testid="insert-line"]');
  fire(source, 'dragstart');
  await new Promise((r) => setTimeout(r, 60));
  const r = target.getBoundingClientRect();
  const samples = [];
  for (let i = 0; i < 10; i++) {
    const y = r.top + 3 + ((r.height - 6) * i) / 9;
    fire(target, 'dragover', { clientX: r.left + r.width / 2, clientY: y });
    await new Promise((res) => requestAnimationFrame(() => res()));
    const el = line();
    samples.push({ cursor: Math.round(y), top: el ? Math.round(parseFloat(el.style.top || '0')) : null, width: el ? Math.round(parseFloat(el.style.width || '0')) : null, opacity: el ? el.style.opacity : null });
    if (i === 6) window.__hold = true;
  }
  return { samples, targetWidth: Math.round(r.width) };
}, point);

// Capture the line while a drag is live.
await p.evaluate(({ id: sourceId, target: targetId }) => {
  const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id) || null;
  const source = byId(sourceId), target = byId(targetId);
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  fire(source, 'dragstart');
  const r = target.getBoundingClientRect();
  fire(target, 'dragover', { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
}, point);
await sl(200);
const box = await p.evaluate(({ target }) => {
  const el = [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === target);
  const r = el.getBoundingClientRect();
  return { x: Math.max(0, r.left - 60), y: Math.max(0, r.top - 40), width: r.width + 120, height: r.height + 80 };
}, point);
await p.screenshot({ path: '/downloads/insert-line-live.png', clip: box });
await p.evaluate(({ id: sourceId, target: targetId }) => {
  const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id) || null;
  const source = byId(sourceId), target = byId(targetId);
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  const r = target.getBoundingClientRect();
  fire(target, 'drop', { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
  fire(source, 'dragend');
}, point);
await sl(600);

const after = await signature();
const lineAfter = await p.evaluate(() => { const el = document.querySelector('[data-testid="insert-line"]'); return el ? el.style.opacity : 'missing'; });
console.log('LINE', JSON.stringify(run));
console.log('TOAST', await p.evaluate(() => (document.body.innerText.match(/(Swapped|Moved|Copied)[^\n]{0,30}/) || [''])[0]));
console.log('CHANGED', JSON.stringify(before) !== JSON.stringify(after));
console.log('LINE AFTER DROP opacity =', lineAfter);
await b.close();
