import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const tag = process.argv[2] || 'panel';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080 });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0,160)));
if (!(await openEditor(p, 'http://localhost:3000'))) { console.log('no editor'); await b.close(); process.exit(1); }
await sl(2500);
const pt = await p.evaluate(() => {
  const el = [...document.querySelectorAll('[data-forge-id]')].find(e => e.getAttribute('data-forge-type') === 'Text' && (e.innerText||'').trim() === 'Claude' && e.getBoundingClientRect().width > 0);
  if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2, id: el.getAttribute('data-forge-id') };
});
console.log('block', JSON.stringify(pt));
if (!pt) { await b.close(); process.exit(1); }
await p.mouse.click(pt.x, pt.y); await sl(900);
const read = () => p.evaluate((id) => { const el = document.querySelector(`[data-forge-id="${id}"]`); if (!el) return null; const cs = getComputedStyle(el); return { text: (el.innerText||'').trim().slice(0,40), color: cs.color, font: cs.fontFamily, size: cs.fontSize }; }, pt.id);
console.log('BEFORE', JSON.stringify(await read()));
await p.screenshot({ path: `/downloads/${tag}-1-before.png` });
const out = await p.evaluate(() => {
  const setV = (el, v) => { const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype; const d = Object.getOwnPropertyDescriptor(proto, 'value').set; d.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  const panel = [...document.querySelectorAll('div,section,aside')].filter(d => d.querySelector('[aria-label="Text value"]')).pop();
  const color = panel.querySelector('[aria-label="Text value"]');
  setV(color, '#ff5c2b');
  const ta = [...panel.querySelectorAll('textarea')].find(t => (t.value||'').trim() === 'Claude') || panel.querySelector('textarea');
  const hadTa = !!ta; if (ta) setV(ta, 'Claude Opus 4.5');
  const font = panel.querySelector('[data-testid="pp-font"]');
  const fontOpts = font ? [...font.options].map(o => o.textContent).slice(0, 6) : [];
  if (font) setV(font, 'Playfair Display, Georgia, serif');
  color.blur(); if (ta) ta.blur();
  return { hadTa, fontFound: !!font, fontOpts, colorVal: color.value };
});
console.log('set', JSON.stringify(out));
await sl(2200);
console.log('AFTER', JSON.stringify(await read()));
await p.screenshot({ path: `/downloads/${tag}-2-after.png` });
console.log('ERR', JSON.stringify(errs.slice(0,2)));
await b.close();
