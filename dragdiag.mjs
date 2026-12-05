import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
if (!(await openEditor(p, 'http://localhost:3100'))) { console.log('no editor'); await b.close(); process.exit(1); }
await sl(2500);
const pt = await p.evaluate(() => { const el = [...document.querySelectorAll('[data-forge-id]')].find(e => e.getAttribute('data-forge-type') === 'Text' && (e.innerText||'').trim() === 'Claude' && e.getBoundingClientRect().width > 0); const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; });
await p.evaluate(() => {
  window.__lt = [];
  new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__lt.push({ start: Math.round(e.startTime), dur: Math.round(e.duration) }); }).observe({ entryTypes: ['longtask'] });
  window.__writes = [];
  const orig = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) { const t = performance.now(); const r = orig.call(this, k, v); window.__writes.push({ key: k, bytes: v.length, ms: Math.round(performance.now() - t) }); return r; };
  window.__strings = 0;
  const js = JSON.stringify;
  JSON.stringify = function (...a) { window.__strings += 1; return js.apply(this, a); };
  window.__mark = (name) => { window.__lt.push({ start: Math.round(performance.now()), dur: 0, mark: name }); };
  window.__t0 = performance.now();
  window.__mark('drag start');
});
await p.mouse.move(pt.x, pt.y); await p.mouse.down(); await sl(120);
for (let i = 1; i <= 20; i++) { await p.mouse.move(pt.x, pt.y + i * 4); await sl(40); }
await p.evaluate(() => window.__mark('drop'));
await p.mouse.up(); await sl(700);
const out = await p.evaluate(() => ({ lt: window.__lt, writes: window.__writes.slice(-6), strings: window.__strings, t0: window.__t0 }));
console.log('STRINGIFY_CALLS', out.strings);
console.log('WRITES', JSON.stringify(out.writes));
for (const e of out.lt) console.log('LT', e.mark ? `MARK ${e.mark}` : `dur=${e.dur}ms at +${e.start - Math.round(out.t0)}ms`);
await b.close();
