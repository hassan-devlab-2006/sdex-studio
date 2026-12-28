import fs from 'node:fs';
import pptr from 'puppeteer-core';
const code = fs.readFileSync('/tmp/last-code.txt','utf8').trim();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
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
const names = () => p.evaluate(() => [...document.querySelectorAll('[role="treeitem"]')].map(r => (r.innerText||'').replace(/\s+/g,' ').trim()).slice(0,10));
console.log('BEFORE', JSON.stringify(await names()));
const hs = await p.$$('[aria-label^="Drag "]');
const from = await hs[5].boundingBox();
const to = await hs[3].boundingBox();
await p.mouse.move(from.x + 7, from.y + 9);
await p.mouse.down();
for (let k = 1; k <= 12; k++) { await p.mouse.move(from.x + 7, from.y + 9 + ((to.y + 3 - from.y) * k) / 12); await sleep(25); }
await p.screenshot({ path: '/downloads/arb-during.png', clip: { x: 76, y: 100, width: 300, height: 430 } });
await p.mouse.up();
await sleep(800);
console.log('AFTER', JSON.stringify(await names()));
await p.screenshot({ path: '/downloads/arb-after.png', clip: { x: 76, y: 100, width: 300, height: 430 } });
// switcher crop on the composed page
const url = fs.readFileSync('/tmp/pv6.txt','utf8').trim();
const q = await b.newPage();
await q.setViewport({ width: 1440, height: 900 });
await q.goto(url, { waitUntil: 'networkidle2' });
await sleep(900);
const box = await q.evaluate(() => {
  const d = [...document.querySelectorAll('details')].find(x => getComputedStyle(x).position === 'fixed');
  if (!d) return null;
  d.open = true;
  const r = d.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
});
console.log('SWITCHER_BOX', JSON.stringify(box));
if (box) {
  await sleep(400);
  const clip = { x: Math.max(0, box.x - 24), y: Math.max(0, box.y - 200), width: Math.min(520, box.w + 60), height: Math.min(320, box.h + 220) };
  await q.screenshot({ path: '/downloads/switcher-open.png', clip });
}
await b.close();
