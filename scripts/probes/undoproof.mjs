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
const parentOf = (id) => p.evaluate((i) => { const el = document.querySelector(`[data-forge-id="${i}"]`); const par = el?.parentElement?.closest('[data-forge-id]'); return par ? { id: par.getAttribute('data-forge-id'), type: par.getAttribute('data-forge-type') } : null; }, id);
const pick = async () => { await p.mouse.click(pair.a.x, pair.a.y); await sl(400); await p.keyboard.down('Shift'); await p.mouse.click(pair.c.x, pair.c.y); await p.keyboard.up('Shift'); await sl(700); };
const undo = async () => { await p.keyboard.down('Control'); await p.keyboard.press('KeyZ'); await p.keyboard.up('Control'); await sl(1100); };
const redo = async () => { await p.keyboard.down('Control'); await p.keyboard.down('Shift'); await p.keyboard.press('KeyZ'); await p.keyboard.up('Shift'); await p.keyboard.up('Control'); await sl(1100); };

await pick();
const before = await parentOf(pair.a.id);
await p.click('[data-testid="sb-group"]'); await sl(1300);
const grouped = await parentOf(pair.a.id);
await p.screenshot({ path: '/downloads/merge-2-grouped.png' });
await undo();
const undone = await parentOf(pair.a.id);
await p.screenshot({ path: '/downloads/merge-3-undo.png' });
await redo();
const redone = await parentOf(pair.a.id);
await p.screenshot({ path: '/downloads/merge-4-redo.png' });
console.log('TREE', JSON.stringify({ before, grouped, undone, redone }));
await undo(); // back to the ungrouped page
await sl(600);
const after = await parentOf(pair.a.id);
console.log('BACK', JSON.stringify(after));

const spot = await p.evaluate(() => {
  const pane = [...document.querySelectorAll('[data-preview-body]')].find(pn => pn.querySelector('[data-forge-id]'));
  const r = pane.getBoundingClientRect();
  for (let y = r.top + 30; y < r.bottom - 80; y += 15) {
    for (let x = r.left + 15; x < r.right - 30; x += 15) {
      const hit = document.elementFromPoint(x, y);
      const host = hit ? hit.closest('[data-forge-id]') : null;
      if (host && host.getAttribute('data-forge-type') === 'Page') return { x, y, right: Math.min(r.right - 10, x + 700), bottom: Math.min(r.bottom - 10, y + 500) };
    }
  }
  return null;
});
console.log('SPOT', JSON.stringify(spot));
if (spot) {
  await p.mouse.move(spot.x, spot.y); await p.mouse.down(); await sl(150);
  for (let i = 1; i <= 16; i++) { await p.mouse.move(spot.x + (spot.right - spot.x) * i / 16, spot.y + (spot.bottom - spot.y) * i / 16); await sl(45); }
  await sl(500);
  await p.screenshot({ path: '/downloads/merge-6-marquee.png' });
  console.log('DURING', JSON.stringify(await p.evaluate(() => ({ selected: [...document.querySelectorAll('[data-selected="true"]')].map(e => e.getAttribute('data-forge-id')).slice(0,6), rect: !!document.querySelector('.border-\\[\\#6ea8ff\\]') }))));
  await p.mouse.up(); await sl(900);
  console.log('MARQUEE', JSON.stringify(await p.evaluate(() => ({ selected: [...document.querySelectorAll('[data-selected="true"]')].map(e => e.getAttribute('data-forge-id')).slice(0,6), groupBtn: !!document.querySelector('[data-testid="sb-group"]') }))));
  await p.screenshot({ path: '/downloads/merge-7-marquee-done.png' });
}
console.log('ERR', JSON.stringify(errs.slice(0,3)));
await b.close();
