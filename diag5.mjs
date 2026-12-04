import fs from 'node:fs';
import pptr from 'puppeteer-core';
const code = fs.readFileSync('/tmp/last-code.txt','utf8').trim();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
p.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0,160)));
await p.goto('https://sdex-studio.vercel.app/', { waitUntil: 'networkidle2' });
await sleep(1200);
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>/Start building/i.test(y.textContent||'')); if(el) el.click(); });
await sleep(500);
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>/Open with a code/i.test(y.textContent||'')); if(el) el.click(); });
await sleep(400);
const i = await p.$('input[aria-label="Connection code"]'); if (i) await i.type(code);
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>/Open project/i.test(y.textContent||'')); if(el) el.click(); });
await sleep(2600);
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>/Start building/i.test(y.textContent||'')); if(el) el.click(); });
await sleep(1500);
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>/^layers$/i.test((y.textContent||'').trim())); if(el) el.click(); });
await sleep(900);
const probe = await p.evaluate(() => {
  const h = document.querySelectorAll('[aria-label^="Drag "]')[5];
  const r = h.getBoundingClientRect();
  const cx = r.x + r.width/2, cy = r.y + r.height/2;
  const top = document.elementFromPoint(cx, cy);
  return { rect: [r.x, r.y, r.width, r.height], top: top ? top.tagName + '|' + (top.className||'').toString().slice(0,40) : null, self: top === h || h.contains(top) };
});
console.log('PROBE', JSON.stringify(probe));
// JS-dispatched native mouse events on the handle
const res = await p.evaluate(async () => {
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const hs = [...document.querySelectorAll('[aria-label^="Drag "]')];
  const h = hs[5], target = hs[3];
  const a = h.getBoundingClientRect(), t = target.getBoundingClientRect();
  const mk = (type, x, y) => new MouseEvent(type, { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0, buttons: type === 'mouseup' ? 0 : 1 });
  const x = a.x + a.width/2, y = a.y + a.height/2;
  h.dispatchEvent(mk('mousedown', x, y));
  await sleep(60);
  for (let k = 1; k <= 10; k++) { document.dispatchEvent(mk('mousemove', x, y + ((t.y - a.y) * k) / 10)); await sleep(30); }
  const mid = { previews: document.querySelectorAll('[class*="arb"]').length, bodyCursor: document.body.style.cursor };
  document.dispatchEvent(mk('mouseup', x, t.y));
  await sleep(500);
  return { mid, names: [...document.querySelectorAll('[role="treeitem"]')].map(r => (r.innerText||'').replace(/\s+/g,' ').trim()).slice(0,10) };
});
console.log('JSDRAG', JSON.stringify(res));
await p.screenshot({ path: '/downloads/arb-js-after.png', clip: { x: 76, y: 100, width: 300, height: 430 } });
await b.close();
