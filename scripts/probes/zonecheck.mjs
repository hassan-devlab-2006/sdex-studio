/**
 * Can a short block still be dropped onto?
 *
 * Finds the shortest container in the canvas and asks it where a pointer at its top edge, its centre
 * and its bottom edge would land. Then does the same at the centre of a 19px text block and drops
 * there, to show the swap that the editor is built around.
 *
 * Usage: node zonecheck.mjs [url]
 */
import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const url = process.argv[2] || process.env.FORGE_URL || 'http://localhost:3100';
const CONTAINERS = ['Section', 'Box', 'Row', 'Stack', 'Grid', 'Card'];
const b = await pptr.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, url))) { console.log('NOEDITOR'); await b.close(); process.exit(1); }
await sl(2500);

const signature = () => p.evaluate(() => [...document.querySelectorAll('[data-forge-id]')].slice(0, 20).map((e) => `${e.getAttribute('data-forge-type')}:${(e.innerText || '').trim().slice(0, 10)}`));
const before = await signature();

const point = await p.evaluate((containers) => {
  const els = [...document.querySelectorAll('[data-forge-id]')];
  const box = (e) => e.getBoundingClientRect();
  const visible = (e) => box(e).width > 0 && box(e).height > 0;
  const short = els
    .filter((e) => containers.includes(e.getAttribute('data-forge-type')) && visible(e) && box(e).height < 45 && box(e).height > 6)
    .sort((a, b2) => box(a).height - box(b2).height)[0];
  const find = (t, txt) => els.find((e) => e.getAttribute('data-forge-type') === t && (e.innerText || '').trim() === txt && visible(e));
  const src = find('Text', 'Claude');
  const tgt = find('Text', 'New chat');
  if (!src || !tgt) return null;
  const rs = box(src);
  const rt = box(tgt);
  return {
    source: src.getAttribute('data-forge-id'),
    text: { id: tgt.getAttribute('data-forge-id'), height: Math.round(rt.height), left: rt.left, width: rt.width, top: rt.top },
    src: { x: rs.left + rs.width / 2, y: rs.top + rs.height / 2 },
    short: short ? { id: short.getAttribute('data-forge-id'), type: short.getAttribute('data-forge-type'), height: Math.round(box(short).height), left: box(short).left, width: box(short).width, top: box(short).top } : null,
  };
}, CONTAINERS);
if (!point) { console.log('NOBLOCKS'); await b.close(); process.exit(1); }

await p.mouse.click(point.src.x, point.src.y);
await sl(400);

const run = await p.evaluate(async ({ source, text, short }) => {
  const byId = (id) => [...document.querySelectorAll('[data-forge-id]')].find((e) => e.getAttribute('data-forge-id') === id) || null;
  const src = byId(source);
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  const ask = async (el, y) => {
    const r = el.getBoundingClientRect();
    fire(el, 'dragover', { clientX: r.left + r.width / 2, clientY: y });
    await new Promise((res) => requestAnimationFrame(() => res()));
    return el.getAttribute('data-drop');
  };
  fire(src, 'dragstart');
  await new Promise((r) => setTimeout(r, 60));
  const out = {};
  if (short) {
    const el = byId(short.id);
    out.short = { type: short.type, height: short.height, top: await ask(el, short.top + 1), middle: await ask(el, short.top + short.height / 2), bottom: await ask(el, short.top + short.height - 1) };
  }
  const t = byId(text.id);
  out.text = { height: text.height, top: await ask(t, text.top + 1), middle: await ask(t, text.top + text.height / 2), bottom: await ask(t, text.top + text.height - 1) };
  return out;
}, point);

// Drop at the vertical centre of the 19px block and see whether the swap happens.
await p.evaluate(({ source, text }) => {
  const byId = (id) => [...document.querySelectorAll('[data-forge-id]')].find((e) => e.getAttribute('data-forge-id') === id) || null;
  const src = byId(source), t = byId(text.id);
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  const r = t.getBoundingClientRect();
  fire(t, 'dragover', { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
  fire(t, 'drop', { clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
  fire(src, 'dragend');
}, point);
await sl(700);

const after = await signature();
const toast = await p.evaluate(() => (document.body.innerText.match(/(Swapped|Moved|Copied)[^\n]{0,30}/) || [''])[0]);
console.log('ZONES', JSON.stringify(run));
console.log('CENTRE DROP ->', toast || '(no toast)', '| tree changed:', JSON.stringify(before) !== JSON.stringify(after));
await b.close();
