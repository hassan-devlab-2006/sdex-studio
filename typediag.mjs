import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
if (!(await openEditor(p, 'http://localhost:3000'))) { console.log('no editor'); await b.close(); process.exit(1); }
await sl(2500);
const pt = await p.evaluate(() => { const el = [...document.querySelectorAll('[data-forge-id]')].find(e => e.getAttribute('data-forge-type') === 'Text' && (e.innerText||'').trim() === 'Claude' && e.getBoundingClientRect().width > 0); const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; });
await p.mouse.click(pt.x, pt.y); await sl(900);
await p.evaluate(() => {
  window.__long = [];
  new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__long.push({ d: Math.round(e.duration), name: e.name, attr: (e.attribution || []).map(a => a.name || a.containerType).slice(0, 2) }); }).observe({ entryTypes: ['longtask'] });
  window.__mut = 0;
  const target = document.querySelector('[data-forge-id]');
  new MutationObserver((m) => { window.__mut += m.length; }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true });
});
const ta = await p.evaluate(() => { const t = [...document.querySelectorAll('textarea')].find(x => (x.value||'').trim().length > 0); if (t) { t.focus(); return true; } return false; });
for (let i = 0; i < 15; i++) { await p.keyboard.type('x'); await sl(80); }
await sl(600);
const out = await p.evaluate(() => ({ long: window.__long.slice(0, 8), longCount: window.__long.length, mutations: window.__mut, previewNodes: document.querySelectorAll('[data-forge-id]').length }));
console.log('TA', ta, 'LONG', JSON.stringify(out));
await b.close();
