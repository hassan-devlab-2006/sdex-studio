import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.env.FORGE_URL || 'http://127.0.0.1:3206';
const b = await pptr.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 760 });
if (!(await openEditor(p, base))) { console.log('NO EDITOR url', p.url()); await b.close(); process.exit(1); }
await sl(1200);
await p.evaluate(() => {
  window.__frames = [];
  let last = performance.now();
  const tick = (t) => { window.__frames.push(t - last); last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
});
const sample = async (label, fn) => {
  await p.evaluate(() => { window.__frames = []; });
  await fn();
  const f = await p.evaluate(() => window.__frames.slice(2));
  const s = f.slice().sort((a, b) => a - b);
  const q = (x) => s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * x))].toFixed(1) : 0;
  const over = s.filter((x) => x > 33.4).length;
  console.log(`FRAMES ${label} n=${s.length} p50=${q(0.5)} p95=${q(0.95)} worst=${(s[s.length - 1] || 0).toFixed(1)} over33ms=${over}`);
};
const setup = await p.evaluate(() => {
  const panes = [...document.querySelectorAll('[data-preview-body]')];
  const pane = panes[0];
  const source = pane?.querySelector('[data-forge-id="text_t012"]');
  const target = pane?.querySelector('[data-forge-id="head_t011"]');
  if (!pane || !source || !target) return null;
  const s = source.getBoundingClientRect();
  const t = target.getBoundingClientRect();
  const r = pane.getBoundingClientRect();
  return {
    nodes: panes.reduce((n, x) => n + x.querySelectorAll('[data-forge-id]').length, 0),
    pane: { x: r.left + r.width / 2, y: r.top + r.height / 2 },
    source: { x: s.left + s.width / 2, y: s.top + s.height / 2 },
    target: { x: t.left + t.width / 2, y: t.top + 7 },
    scrollHeight: pane.scrollHeight,
    clientHeight: pane.clientHeight,
  };
});
if (!setup) { console.log('NO CANVAS TARGET'); await b.close(); process.exit(2); }
console.log('NODES', setup.nodes, 'SCROLL', setup.scrollHeight, setup.clientHeight);
await sample('idle', async () => { await sl(1500); });
await p.$eval('[data-preview-body] [data-forge-id="text_t012"]', (e) => e.click());
await sample('drag', async () => {
  await p.mouse.move(setup.source.x, setup.source.y);
  await p.mouse.down(); await sl(120);
  for (let i = 1; i <= 22; i++) {
    await p.mouse.move(setup.source.x + (setup.target.x - setup.source.x) * i / 22, setup.source.y + (setup.target.y - setup.source.y) * i / 22);
    await sl(35);
  }
  await p.mouse.up(); await sl(250);
});
await p.keyboard.down('Control'); await p.keyboard.press('KeyZ'); await p.keyboard.up('Control'); await sl(300);
await sample('scroll', async () => {
  await p.mouse.move(setup.pane.x, setup.pane.y);
  for (let i = 0; i < 9; i++) { await p.mouse.wheel({ deltaY: 120 }); await sl(90); }
});
await p.evaluate(() => { const pane = document.querySelector('[data-preview-body]'); if (pane) pane.scrollTop = 0; });
await sample('select', async () => {
  await p.mouse.click(setup.source.x, setup.source.y);
  await sl(450);
});
const mem = await p.evaluate(() => ({ heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, domNodes: document.querySelectorAll('*').length, asleep: document.querySelectorAll('[data-asleep]').length }));
console.log('MEM', JSON.stringify(mem));
await b.close();
