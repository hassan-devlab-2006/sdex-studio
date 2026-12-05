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
  if (!pane) return null;
  const ok = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 30 || r.height < 12) return null;
    if (r.top < 130 || r.bottom > window.innerHeight - 150) return null;
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const hit = document.elementFromPoint(x, y);
    const host = hit ? hit.closest('[data-forge-id]') : null;
    return host === el ? { x, y, r } : null;
  };
  const byParent = new Map();
  for (const el of pane.querySelectorAll('[data-forge-id]')) {
    if (el.getAttribute('data-forge-type') === 'Page') continue;
    const box = ok(el);
    if (!box) continue;
    const parent = el.parentElement?.closest('[data-forge-id]');
    if (!parent) continue;
    const key = parent.getAttribute('data-forge-id');
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push({ el, box });
  }
  for (const [parentId, kids] of byParent) {
    if (kids.length < 2) continue;
    const [a, c] = kids;
    const ca = getComputedStyle(a.el), cc = getComputedStyle(c.el);
    const d = (k, el) => ({ id: el.getAttribute('data-forge-id'), x: k.x, y: k.y, text: (el.innerText||'').trim().slice(0,14), color: ca.color, font: ca.fontFamily.split(',')[0], size: ca.fontSize, w: Math.round(k.r.width), h: Math.round(k.r.height), top: Math.round(k.r.top), left: Math.round(k.r.left) });
    return { parentId, a: { ...d(a.box, a.el), color: ca.color, font: ca.fontFamily.split(',')[0], size: ca.fontSize }, c: { ...d(c.box, c.el), color: cc.color, font: cc.fontFamily.split(',')[0], size: cc.fontSize } };
  }
  return null;
});
console.log('PAIR', JSON.stringify(pair));
if (!pair) { console.log('no sibling pair'); await b.close(); process.exit(1); }
const state = () => p.evaluate((ids) => {
  const get = (id) => document.querySelector(`[data-forge-id="${id}"]`);
  const a = get(ids[0]), c = get(ids[1]);
  const parentOf = (el) => el?.parentElement?.closest('[data-forge-id]');
  const pa = parentOf(a), pc = parentOf(c);
  const groupBtn = document.querySelector('[data-testid="sb-group"]');
  const ungroupBtn = document.querySelector('[data-testid="sb-ungroup"]');
  const style = (el) => { if (!el) return null; const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); return { color: cs.color, font: cs.fontFamily.split(',')[0], size: cs.fontSize, w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top) }; };
  return {
    selected: document.querySelectorAll('[data-selected="true"]').length,
    selectedIds: [...document.querySelectorAll('[data-selected="true"]')].map(e => e.getAttribute('data-forge-id')).slice(0,4),
    parentA: pa?.getAttribute('data-forge-id') ?? null,
    parentType: pa?.getAttribute('data-forge-type') ?? null,
    sameParent: !!pa && !!pc && pa === pc,
    parentName: pa ? (pa.getAttribute('data-forge-type') + ' ' + (pa.getAttribute('data-forge-name') ?? '')) : null,
    groupBtn: !!groupBtn, ungroupBtn: !!ungroupBtn,
    a: style(a), c: style(c),
    layerGroup: [...document.querySelectorAll('[role="treeitem"], [data-testid*="layer"]')].map(e => (e.textContent||'').trim()).filter(t => /group/i.test(t)).slice(0,3),
  };
}, [pair.a.id, pair.c.id]);

await p.mouse.click(pair.a.x, pair.a.y); await sl(500);
await p.keyboard.down('Shift'); await p.mouse.click(pair.c.x, pair.c.y); await p.keyboard.up('Shift'); await sl(800);
console.log('MULTI', JSON.stringify(await state()));
await p.screenshot({ path: '/downloads/merge-1-multi.png' });

await p.click('[data-testid="sb-group"]'); await sl(1500);
console.log('TOAST', await p.evaluate(() => { const el = [...document.querySelectorAll('div,span,p')].find(e => /Group blocks|Grouped|Select at least/.test(e.textContent || '') && e.children.length === 0); return el ? el.textContent.slice(0, 400) : 'none'; }));
console.log('GROUPED', JSON.stringify(await state()));
await p.screenshot({ path: '/downloads/merge-2-grouped.png' });

await p.click('[data-testid="sb-ungroup"]'); await sl(1500);
console.log('UNGROUPED', JSON.stringify(await state()));
await p.screenshot({ path: '/downloads/merge-3-ungrouped.png' });

// group again, then undo it in one keystroke
await p.mouse.click(pair.a.x, pair.a.y); await sl(400);
await p.keyboard.down('Shift'); await p.mouse.click(pair.c.x, pair.c.y); await p.keyboard.up('Shift'); await sl(600);
await p.click('[data-testid="sb-group"]'); await sl(1200);
const grouped2 = await state();
await p.keyboard.down('Control'); await p.keyboard.press('KeyZ'); await p.keyboard.up('Control'); await sl(1200);
console.log('AFTER_UNDO', JSON.stringify(await state()));
console.log('wasGrouped', JSON.stringify({ sameParent: grouped2.sameParent, parentType: grouped2.parentType }));
await p.screenshot({ path: '/downloads/merge-4-undo.png' });
console.log('ERR', JSON.stringify(errs.slice(0,3)));
await b.close();
