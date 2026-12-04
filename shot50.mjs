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
// Layers tab
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>/^layers$/i.test((y.textContent||'').trim())); if(el) el.click(); });
await sleep(800);
const names = async () => p.evaluate(() => [...document.querySelectorAll('[aria-label^="Drag "]')].map(e => e.getAttribute('aria-label').replace(/^Drag | to reorder$/g,'')).slice(0, 10));
console.log('before', JSON.stringify(await names()));
await p.screenshot({ path: '/downloads/dnd-before.png', clip: { x: 76, y: 100, width: 300, height: 420 } });
const handles = await p.$$('[aria-label^="Drag "]');
console.log('handles', handles.length);
if (handles.length >= 4) {
  const a = await handles[5].boundingBox();
  const c = await handles[4].boundingBox();
  await p.mouse.move(a.x + 7, a.y + 9);
  await p.mouse.down();
  for (let k = 1; k <= 8; k++) { await p.mouse.move(a.x + 7, a.y + 9 + ((c.y - a.y) * k) / 8); await sleep(30); }
  await p.screenshot({ path: '/downloads/dnd-during.png', clip: { x: 76, y: 100, width: 300, height: 420 } });
  await p.mouse.up();
  await sleep(700);
}
console.log('after', JSON.stringify(await names()));
await p.screenshot({ path: '/downloads/dnd-after.png', clip: { x: 76, y: 100, width: 300, height: 420 } });
await b.close();
