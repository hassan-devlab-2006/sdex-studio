import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
if (!(await openEditor(p, process.env.FORGE_URL || 'http://localhost:3100'))) { console.log('NO EDITOR url', p.url()); await b.close(); process.exit(1); }
await sl(2500);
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
  console.log(`FRAMES ${label} n=${s.length} p50=${q(0.5)} p95=${q(0.95)} worst=${(s[s.length-1]||0).toFixed(1)} over33ms=${over}`);
};
const nodes = await p.evaluate(() => document.querySelectorAll('[data-forge-id]').length);
console.log('NODES', nodes);
await sample('idle', async () => { await sl(2000); });
const pt = await p.evaluate(() => { const el = [...document.querySelectorAll('[data-forge-id]')].find(e => e.getAttribute('data-forge-type') === 'Text' && (e.innerText||'').trim() === 'Claude' && e.getBoundingClientRect().width > 0); const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; });
await sample('drag', async () => {
  await p.mouse.move(pt.x, pt.y); await p.mouse.down(); await sl(120);
  for (let i = 1; i <= 20; i++) { await p.mouse.move(pt.x, pt.y + i * 4); await sl(40); }
  await p.mouse.up(); await sl(400);
});
await sample('scroll', async () => {
  for (let i = 0; i < 12; i++) { await p.mouse.wheel({ deltaY: 120 }); await sl(120); }
});
await sample('select+type', async () => {
  await p.mouse.click(pt.x, pt.y); await sl(600);
  const ta = await p.evaluate(() => { const t = [...document.querySelectorAll('textarea')].find(x => (x.value||'').trim().length > 0); return !!t; });
  if (ta) { await p.evaluate(() => { const t = [...document.querySelectorAll('textarea')].find(x => (x.value||'').trim().length > 0); t.focus(); }); for (let i = 0; i < 20; i++) { await p.keyboard.type('x'); await sl(60); } }
  await sl(300);
});
const mem = await p.evaluate(() => ({ heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, nodes: document.querySelectorAll('*').length }));
console.log('MEM', JSON.stringify(mem));
await b.close();
