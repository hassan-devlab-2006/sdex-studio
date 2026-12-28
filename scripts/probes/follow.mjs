/**
 * Does anything move between the pointer and the block during a drag?
 *
 * A drag highlight that changes the measured size of a preview would re-scale the whole frame
 * (FitBox measures its content), which reads as the block sliding under the cursor. This samples
 * the preview transform and the hovered block's box across a drag and reports every change.
 *
 * Usage: node follow.mjs [url]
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

const result = await p.evaluate(async ({ id: sourceId, target: targetId }) => {
  const byId = (id) => [...document.querySelectorAll("[data-forge-id]")].find((e) => e.getAttribute("data-forge-id") === id) || null;
  const source = byId(sourceId);
  const target = byId(targetId);
  if (!source || !target) return { error: 'missing element' };
  const dt = new DataTransfer();
  const fire = (el, type, extra = {}) => el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt, ...extra }));
  const frames = () => [...document.querySelectorAll('[style*="transform: scale"]')].map((e) => e.style.transform);
  const transforms = new Set(frames());
  const boxes = new Set();
  const drops = new Set();
  fire(source, 'dragstart');
  await new Promise((r) => setTimeout(r, 60));
  const r = target.getBoundingClientRect();
  for (let i = 0; i < 60; i++) {
    const y = r.top + 4 + ((r.height - 8) * (i % 10)) / 10;
    fire(target, 'dragover', { clientX: r.left + r.width / 2, clientY: y });
    await new Promise((res) => requestAnimationFrame(() => res()));
    frames().forEach((t) => transforms.add(t));
    const rr = target.getBoundingClientRect();
    boxes.add(`${Math.round(rr.width)}x${Math.round(rr.height)}`);
    drops.add(String(target.getAttribute('data-drop')));
  }
  fire(target, 'dragend');
  return { transforms: [...transforms], boxes: [...boxes], drops: [...drops] };
}, point);

console.log('FOLLOW', JSON.stringify(result));
await b.close();
