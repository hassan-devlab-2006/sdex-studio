/**
 * Drag proof: selects one block, then drags it onto a sibling and checks the tree really changed.
 *
 * The earlier probe pressed the mouse without selecting first, and only draggable blocks (the
 * selected one) can start a drag, so it never exercised a drop. This one clicks to select, then
 * fires the HTML5 drag sequence with a real DataTransfer, which is what the editor listens to.
 *
 * It also counts JSON.stringify calls and frame times across a run of dragOver events, so the
 * cost of a drag is measured rather than guessed.
 *
 * Usage: node dragprove.mjs [url]
 */
import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.argv[2] || process.env.FORGE_URL || 'http://localhost:3100';
const b = await pptr.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080 });
if (!(await openEditor(p, url))) { console.log('NOEDITOR'); await b.close(); process.exit(1); }
await sl(2500);

const signature = () =>
  p.evaluate(() => [...document.querySelectorAll('[data-forge-id]')].slice(0, 40).map((e) => `${e.getAttribute('data-forge-type')}:${(e.innerText || '').trim().slice(0, 12)}`));

const before = await signature();

// 1. Select the source block. Only a selected block is draggable.
const point = await p.evaluate(() => {
  const els = [...document.querySelectorAll('[data-forge-id]')];
  const find = (type, text) => els.find((e) => e.getAttribute('data-forge-type') === type && (e.innerText || '').trim() === text && e.getBoundingClientRect().width > 0);
  const a = find('Text', 'Claude');
  const c = find('Text', 'New chat');
  if (!a || !c) return null;
  const ra = a.getBoundingClientRect();
  const rc = c.getBoundingClientRect();
  return { id: a.getAttribute('data-forge-id'), target: c.getAttribute('data-forge-id'), ax: ra.left + ra.width / 2, ay: ra.top + ra.height / 2, cx: rc.left + rc.width / 2, cy: rc.top + rc.height / 2 };
});
if (!point) { console.log('NOBLOCKS'); await b.close(); process.exit(1); }
await p.mouse.click(point.ax, point.ay);
await sl(400);

// 2. Instrument, then drag with the HTML5 event sequence the editor actually listens to.
await p.evaluate(() => {
  window.__jsCalls = 0;
  window.__jsStacks = {};
  window.__origStringify = JSON.stringify;
  JSON.stringify = function (...args) {
    window.__jsCalls++;
    const line = (new Error().stack || '').split('\n')[2] || '?';
    window.__jsStacks[line] = (window.__jsStacks[line] || 0) + 1;
    return window.__origStringify.apply(this, args);
  };
});

const dragResult = await p.evaluate(async ({ id: sourceId, target: targetId, cx, cy }) => {
  const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id) || null;
  const source = byId(sourceId);
  const target = byId(targetId);
  if (!source || !target) return { error: 'missing element', sourceId, targetId };
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));

  const frames = [];
  const moves = [];
  let last = performance.now();
  let running = true;
  const tick = () => { const now = performance.now(); frames.push(now - last); last = now; if (running) requestAnimationFrame(tick); };
  requestAnimationFrame(tick);

  fire(source, 'dragstart');
  await new Promise((r) => setTimeout(r, 60));

  // Move across the canvas in steps, hovering the target edge for most of them.
  const r = target.getBoundingClientRect();
  for (let i = 0; i < 90; i++) {
    const y = r.top + 4 + ((r.height - 8) * (i % 10)) / 10;
    // The dispatch returns after React has handled the event, so this is the work one pointer move costs.
    const t0 = performance.now();
    fire(target, 'dragover', { clientX: r.left + r.width / 2, clientY: y });
    moves.push(performance.now() - t0);
    await new Promise((res) => requestAnimationFrame(() => res()));
  }
  running = false;

  const hovered = target.getAttribute('data-drop');
  fire(target, 'drop', { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
  fire(source, 'dragend');
  await new Promise((res) => setTimeout(res, 400));

  const sorted = frames.slice(3).sort((a, b2) => a - b2);
  const pick = (q) => sorted.length ? Math.round(sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] * 10) / 10 : null;
  const moveSorted = moves.slice(5).sort((a, b4) => a - b4);
  const movePick = (q) => moveSorted.length ? Math.round(moveSorted[Math.min(moveSorted.length - 1, Math.floor(moveSorted.length * q))] * 100) / 100 : null;
  const top = Object.entries(window.__jsStacks).sort((a, b3) => b3[1] - a[1]).slice(0, 5);
  return { hovered, jsCalls: window.__jsCalls, moveP50: movePick(0.5), moveP95: movePick(0.95), moveMax: moveSorted.length ? Math.round(moveSorted[moveSorted.length - 1] * 100) / 100 : null, topStacks: top, frames: sorted.length, p50: pick(0.5), p95: pick(0.95), worst: sorted.length ? Math.round(sorted[sorted.length - 1] * 10) / 10 : null, over33: sorted.filter((f) => f > 33).length };
}, point);

await sl(600);
const after = await signature();
const toast = await p.evaluate(() => (document.body.innerText.match(/(Swapped|Moved|Copied)[^\n]{0,40}/) || [''])[0]);

console.log('DRAG    ', JSON.stringify(dragResult));
console.log('BEFORE  ', JSON.stringify(before));
console.log('AFTER   ', JSON.stringify(after));
console.log('TOAST   ', toast);
console.log('CHANGED ', JSON.stringify(before) !== JSON.stringify(after));
await b.close();
