import fs from 'node:fs';
import pptr from 'puppeteer-core';
const code = fs.readFileSync('/tmp/last-code.txt','utf8').trim();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
p.on('pageerror', e => console.log('PAGEERROR', String(e).slice(0,200)));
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
await sleep(1000);
const rows = async () => p.evaluate(() => [...document.querySelectorAll('[role="treeitem"]')].map(r => (r.innerText||'').replace(/\s+/g,' ').trim()).slice(0, 10));
const meta = await p.evaluate(() => ({
  rows: document.querySelectorAll('[role="treeitem"]').length,
  tree: !!document.querySelector('[role="tree"]'),
  header: (document.querySelector('aside[aria-label="Project controls"]')?.innerText||'').split('\n').slice(0,3).join(' | '),
}));
console.log('META', JSON.stringify(meta));
console.log('BEFORE', JSON.stringify(await rows()));
await p.screenshot({ path: '/downloads/arb-before.png', clip: { x: 76, y: 100, width: 300, height: 430 } });
const handles = await p.$$('[aria-label^="Drag "]');
console.log('HANDLES', handles.length);
let during = false;
if (handles.length >= 6) {
  const from = await handles[5].boundingBox();
  const to = await handles[3].boundingBox();
  await p.mouse.move(from.x + 7, from.y + 9);
  await p.mouse.down();
  for (let k = 1; k <= 10; k++) { await p.mouse.move(from.x + 7, from.y + 9 + ((to.y - from.y) * k) / 10); await sleep(25); }
  during = await p.evaluate(() => !!document.querySelector('[role="treeitem"][aria-grabbed="true"], [data-dnd-preview], .arb-drag-preview') || document.querySelectorAll('[role="treeitem"]').length > 0);
  await p.screenshot({ path: '/downloads/arb-during.png', clip: { x: 76, y: 100, width: 300, height: 430 } });
  await p.mouse.up();
  await sleep(900);
}
console.log('DURING_SEEN', during);
console.log('AFTER', JSON.stringify(await rows()));
await p.screenshot({ path: '/downloads/arb-after.png', clip: { x: 76, y: 100, width: 300, height: 430 } });
// keyboard nav check
const kb = await p.evaluate(() => {
  const r = document.querySelector('[role="treeitem"]');
  if (!r) return 'no rows';
  r.click();
  return 'clicked';
});
await p.keyboard.press('ArrowDown');
await p.keyboard.press('ArrowDown');
await sleep(300);
const focused = await p.evaluate(() => (document.activeElement?.innerText||'').replace(/\s+/g,' ').trim().slice(0,40));
console.log('KB', kb, 'focused:', focused);
await b.close();
