import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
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
    byParent.get(key).push({ id: el.getAttribute('data-forge-id'), x: box.x, y: box.y, text: (el.innerText||'').trim().slice(0,20) });
  }
  for (const [, kids] of byParent) if (kids.length >= 2) return { a: kids[0], c: kids[1] };
  return null;
});
console.log('PAIR', JSON.stringify(pair));
await p.mouse.click(pair.a.x, pair.a.y); await sl(400);
await p.keyboard.down('Shift'); await p.mouse.click(pair.c.x, pair.c.y); await p.keyboard.up('Shift'); await sl(600);
await p.click('[data-testid="sb-group"]'); await sl(1200);
await p.click('[data-testid="code-open"]'); await sl(2500);
const code = await p.evaluate(() => {
  const pre = [...document.querySelectorAll('pre,code')].map(e => e.textContent || '').sort((a, b) => b.length - a.length)[0] || '';
  return pre;
});
console.log('CODELEN', code.length);
const idx = code.indexOf(pair.c.text);
console.log('SNIPPET', JSON.stringify(code.slice(Math.max(0, idx - 700), idx + 200)));
console.log('HAS_GROUP_TOKEN', /Group|group-/.test(code.slice(Math.max(0, idx - 700), idx + 200)));
console.log('IMPORTS', JSON.stringify(code.split('\n').filter(l => /^import/.test(l)).slice(0, 6)));
await p.screenshot({ path: '/downloads/export-group.png' });
await b.close();
