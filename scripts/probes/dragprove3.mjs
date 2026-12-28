import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const tag = process.argv[2] || 'proof';
const BASE = process.argv[3] || 'http://localhost:3000';
const sl = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080 });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
const opened = await openEditor(p, BASE);
if (!opened) { console.log('editor not visible'); await b.close(); process.exit(1); }
await sl(2500);
const order = () => p.evaluate(() => {
  const pane = [...document.querySelectorAll('[data-preview-body]')].filter(pn => pn.querySelector('[data-forge-id]'))[0];
  return [...pane.querySelectorAll('[data-forge-id]')].filter(e => e.getBoundingClientRect().height > 6)
    .map(e => `${e.getAttribute('data-forge-type')}:${(e.innerText||'').replace(/\s+/g,' ').trim().slice(0,10)}`).slice(0, 18);
});
const geo = await p.evaluate(() => {
  const pane = [...document.querySelectorAll('[data-preview-body]')].filter(pn => pn.querySelector('[data-forge-id]'))[0];
  const ok = (el) => { const r = el.getBoundingClientRect(); if (r.height < 10 || r.width < 20) return null; const x = r.left + r.width/2, y = r.top + r.height/2; const hit = document.elementFromPoint(x, y); const host = hit ? hit.closest('[data-forge-id]') : null; return host === el ? { x, y, top: r.top, h: r.height } : null; };
  const all = [...pane.querySelectorAll('[data-forge-id]')];
  let src = null, sb = null;
  for (const c of all) { if (!['Button','Badge','Text'].includes(c.getAttribute('data-forge-type'))) continue; const box = ok(c); if (box) { src = c; sb = box; break; } }
  let dst = null, db = null;
  for (const d of all) { if (d === src) continue; if (!['Heading','Text','Row','Stack','Card'].includes(d.getAttribute('data-forge-type'))) continue; const box = ok(d); if (box && sb && Math.abs(box.y - sb.y) > 40) { dst = d; db = box; break; } }
  if (!src || !dst) return { fail: true };
  return { from: { x: sb.x, y: sb.y }, to: { x: db.x, y: db.top + 3 }, src: src.getAttribute('data-forge-type') + ':' + (src.innerText||'').slice(0,14), dst: dst.getAttribute('data-forge-type') + ':' + (dst.innerText||'').slice(0,14) };
});
console.log('geo', JSON.stringify(geo));
console.log('before', JSON.stringify(await order()));
if (geo && !geo.fail) {
  await p.mouse.click(geo.from.x, geo.from.y);
  await sl(800);
  console.log('selected', await p.evaluate(() => document.querySelectorAll('[data-selected="true"]').length));
  await p.screenshot({ path: `/downloads/${tag}-1-selected.png` });
  await p.mouse.move(geo.from.x, geo.from.y);
  await p.mouse.down();
  await sl(150);
  for (let i = 1; i <= 20; i++) { await p.mouse.move(geo.from.x + (geo.to.x - geo.from.x) * i / 20, geo.from.y + (geo.to.y - geo.from.y) * i / 20); await sl(45); }
  await sl(500);
  console.log('dbg', JSON.stringify(await p.evaluate(() => window.__forgeDnd || null)), 'hint', await p.evaluate(() => document.querySelector('[data-drop]')?.getAttribute('data-drop') || 'none'));
  await p.screenshot({ path: `/downloads/${tag}-2-mid.png` });
  await p.mouse.up();
  await sl(1600);
  console.log('after', JSON.stringify(await order()));
  await p.screenshot({ path: `/downloads/${tag}-3-after.png` });
}
console.log('ERR', JSON.stringify(errs.slice(0,3)));
await b.close();
