import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0,160)));
if (!(await openEditor(p, 'http://localhost:3000'))) { console.log('no editor'); await b.close(); process.exit(1); }
await sl(2500);
const pair = await p.evaluate(() => {
  const pane = [...document.querySelectorAll('[data-preview-body]')].find(pn => pn.querySelector('[data-forge-id]'));
  const ok = (el) => { const r = el.getBoundingClientRect(); if (r.width < 30 || r.height < 12 || r.top < 130 || r.bottom > window.innerHeight - 150) return null; const x = r.left + r.width/2, y = r.top + r.height/2; const hit = document.elementFromPoint(x, y); const host = hit ? hit.closest('[data-forge-id]') : null; return host === el ? { x, y } : null; };
  const byParent = new Map();
  for (const el of pane.querySelectorAll('[data-forge-id]')) {
    if (el.getAttribute('data-forge-type') === 'Page') continue;
    const box = ok(el); if (!box) continue;
    const parent = el.parentElement?.closest('[data-forge-id]'); if (!parent) continue;
    const key = parent.getAttribute('data-forge-id');
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push({ id: el.getAttribute('data-forge-id'), x: box.x, y: box.y });
  }
  for (const [, kids] of byParent) if (kids.length >= 2) return { a: kids[0], c: kids[1] };
  return null;
});
console.log('PAIR', JSON.stringify(pair));
await p.mouse.click(pair.a.x, pair.a.y); await sl(400);
await p.keyboard.down('Shift'); await p.mouse.click(pair.c.x, pair.c.y); await p.keyboard.up('Shift'); await sl(700);
await p.click('[data-testid="sb-group"]'); await sl(1300);
// open the Layers tab
const tab = await p.evaluate(() => { const btn = [...document.querySelectorAll('button')].find(e => /layers/i.test(e.textContent || '')); if (btn) { btn.click(); return btn.outerHTML.slice(0, 120); } return false; });
await sl(1200);
const rows = await p.evaluate(() => [...document.querySelectorAll('[role="treeitem"]')].map(e => ({ text: (e.textContent||'').trim().slice(0,24), expanded: e.getAttribute('aria-expanded') })).filter(r => /group/i.test(r.text)).slice(0,4));
console.log('TAB', tab, 'ROWS', JSON.stringify(rows));
console.log('TREE_COUNT', await p.evaluate(() => document.querySelectorAll('[role="treeitem"]').length));
await p.screenshot({ path: '/downloads/merge-8-layer-tree.png' });
console.log('ERR', JSON.stringify(errs.slice(0,2)));
await b.close();
