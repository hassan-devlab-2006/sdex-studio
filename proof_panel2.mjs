import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0,160)));
if (!(await openEditor(p, 'http://localhost:3000'))) { console.log('no editor'); await b.close(); process.exit(1); }
await sl(2500);
const pt = await p.evaluate(() => { const el = [...document.querySelectorAll('[data-forge-id]')].find(e => e.getAttribute('data-forge-type') === 'Text' && (e.innerText||'').trim() === 'Claude' && e.getBoundingClientRect().width > 0); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2, id: el.getAttribute('data-forge-id') }; });
if (!pt) { console.log('block not found'); await b.close(); process.exit(1); }
await p.mouse.click(pt.x, pt.y); await sl(1000);
const read = () => p.evaluate((id) => { const el = document.querySelector(`[data-forge-id="${id}"]`); if (!el) return null; const cs = getComputedStyle(el); return { text: (el.innerText||'').trim().slice(0,40), color: cs.color, font: cs.fontFamily.split(',')[0], size: cs.fontSize }; }, pt.id);
console.log('BEFORE', JSON.stringify(await read()));
await p.screenshot({ path: '/downloads/panel-1-before.png' });
const found = await p.evaluate(() => {
  const weight = document.querySelector('[aria-label="Weight"]');
  let root = weight; for (let i = 0; i < 9 && root && root.parentElement; i++) root = root.parentElement;
  const cands = [...root.querySelectorAll('*')].filter(e => (e.textContent||'').trim() === 'Claude' && e.children.length === 0);
  return cands.map(e => ({ tag: e.tagName, role: e.getAttribute('role'), ce: e.getAttribute('contenteditable'), cls: (e.className||'').toString().slice(0,40) }));
});
console.log('content cands', JSON.stringify(found));
const out = await p.evaluate(() => {
  const setV = (el, v) => { const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  const weight = document.querySelector('[aria-label="Weight"]');
  let root = weight; for (let i = 0; i < 9 && root && root.parentElement; i++) root = root.parentElement;
  const color = root.querySelector('[aria-label="Text value"]'); setV(color, '#ff5c2b');
  const font = root.querySelector('[data-testid="pp-font"]');
  const opt = font ? [...font.options].find(o => o.textContent.trim() === 'Playfair') : null;
  if (opt) setV(font, opt.value);
  const ta = [...root.querySelectorAll('textarea')].find(t => (t.value||'').trim() === 'Claude');
  let edited = 'none';
  if (ta) { ta.focus(); setV(ta, 'Claude Opus 4.5'); ta.blur(); edited = 'textarea'; }
  color.blur(); if (font) font.blur();
  return { edited, font: font ? font.value : null, color: color.value };
});
console.log('set', JSON.stringify(out));
await sl(2500);
console.log('AFTER', JSON.stringify(await read()));
await p.screenshot({ path: '/downloads/panel-2-after.png' });
console.log('ERR', JSON.stringify(errs.slice(0,2)));
await b.close();
