import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
if (!(await openEditor(p, 'http://localhost:3100'))) { console.log('no editor'); await b.close(); process.exit(1); }
await sl(2500);
const run = async (label) => {
  await p.evaluate(() => { window.__f = []; let last = performance.now(); const t = (n) => { window.__f.push(n - last); last = n; requestAnimationFrame(t); }; requestAnimationFrame(t); });
  const pt = await p.evaluate(() => { const el = [...document.querySelectorAll('[data-forge-id]')].find(e => e.getAttribute('data-forge-type') === 'Text' && (e.innerText||'').trim() === 'Claude' && e.getBoundingClientRect().width > 0); const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; });
  await p.mouse.click(pt.x, pt.y); await sl(500);
  await p.evaluate(() => { window.__f = []; });
  await p.mouse.move(pt.x, pt.y); await p.mouse.down(); await sl(120);
  for (let i = 1; i <= 20; i++) { await p.mouse.move(pt.x, pt.y + i * 4); await sl(40); }
  await p.mouse.up(); await sl(500);
  const f = await p.evaluate(() => window.__f.slice(2));
  const s = f.slice().sort((a, c) => a - c);
  const q = (x) => s.length ? +s[Math.min(s.length - 1, Math.floor(s.length * x))].toFixed(1) : 0;
  console.log(`DRAG ${label} n=${s.length} p50=${q(0.5)} p95=${q(0.95)} worst=${(s[s.length-1]||0).toFixed(1)} over33=${s.filter(x => x > 33.4).length}`);
};
await run('library open');
const toggle = await p.$('[data-testid="library-toggle"]');
if (toggle) { await toggle.click(); await sl(900); await run('library closed'); }
await b.close();
