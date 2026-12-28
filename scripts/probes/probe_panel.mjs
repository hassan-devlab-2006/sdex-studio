import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080 });
if (!(await openEditor(p, 'http://localhost:3000'))) { console.log('no editor'); await b.close(); process.exit(1); }
await sl(2000);
// select the Claude text block by clicking it
const pt = await p.evaluate(() => {
  const el = [...document.querySelectorAll('[data-forge-id]')].find(e => e.getAttribute('data-forge-type') === 'Text' && (e.innerText||'').trim() === 'Claude' && e.getBoundingClientRect().width > 0);
  if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2, id: el.getAttribute('data-forge-id') };
});
console.log('pt', JSON.stringify(pt));
if (pt) { await p.mouse.click(pt.x, pt.y); await sl(900); }
const panel = await p.evaluate(() => {
  const side = [...document.querySelectorAll('aside,section,div')].filter(d => /PROPERTIES/i.test(d.textContent || '') && d.querySelector('input')).pop();
  const scope = side || document.body;
  const rows = [...scope.querySelectorAll('button,select,input,[role="button"]')].map(e => {
    const lbl = e.getAttribute('aria-label') || e.getAttribute('placeholder') || e.textContent.trim().slice(0,24) || '';
    return `${e.tagName.toLowerCase()}${e.type?(':'+e.type):''}|${lbl}|${(e.value||'').slice(0,14)}|${(e.className||'').toString().slice(0,40)}`;
  });
  return { count: rows.length, rows: rows.slice(0, 90), fontish: [...document.querySelectorAll('*')].filter(e=>/font/i.test(e.className||'')).slice(0,5).map(e=>e.tagName+'.'+e.className) };
});
console.log(JSON.stringify(panel, null, 1));
await b.close();
