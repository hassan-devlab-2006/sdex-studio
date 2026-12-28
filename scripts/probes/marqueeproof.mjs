import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0,160)));
if (!(await openEditor(p, 'http://localhost:3000'))) { console.log('no editor'); await b.close(); process.exit(1); }
await sl(2500);
const pane = await p.evaluate(() => {
  const pane = [...document.querySelectorAll('[data-preview-body]')].find(pn => pn.querySelector('[data-forge-id]'));
  const r = pane.getBoundingClientRect();
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
});
console.log('PANE', JSON.stringify(pane));
const from = { x: pane.left + 40, y: pane.top + 60 };
const to = { x: pane.left + 900, y: pane.top + 420 };
await p.mouse.move(from.x, from.y); await p.mouse.down(); await sl(150);
for (let i = 1; i <= 18; i++) { await p.mouse.move(from.x + (to.x - from.x) * i / 18, from.y + (to.y - from.y) * i / 18); await sl(45); }
await sl(500);
await p.screenshot({ path: '/downloads/merge-6-marquee.png' });
console.log('DURING', JSON.stringify(await p.evaluate(() => ({ selected: [...document.querySelectorAll('[data-selected="true"]')].map(e => e.getAttribute('data-forge-id')).slice(0,6), count: document.querySelectorAll('[data-selected="true"]').length, groupBtn: !!document.querySelector('[data-testid="sb-group"]') }))));
await p.mouse.up(); await sl(900);
console.log('AFTER', JSON.stringify(await p.evaluate(() => ({ selected: [...document.querySelectorAll('[data-selected="true"]')].map(e => e.getAttribute('data-forge-id')).slice(0,6), count: document.querySelectorAll('[data-selected="true"]').length, groupBtn: !!document.querySelector('[data-testid="sb-group"]') }))));
await p.screenshot({ path: '/downloads/merge-7-marquee-done.png' });
console.log('ERR', JSON.stringify(errs.slice(0,3)));
await b.close();
