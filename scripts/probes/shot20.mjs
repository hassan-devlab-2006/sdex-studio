import fs from 'node:fs';
import pptr from 'puppeteer-core';
const code = fs.readFileSync('/tmp/last-code.txt', 'utf8').trim();
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
await p.goto('https://sdex-studio.vercel.app/', { waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 900));
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /Open with a code/i.test(y.textContent || '')); x && x.click(); });
await new Promise(r => setTimeout(r, 400));
const i = await p.$('input[aria-label="Connection code"]');
if (i) await i.type(code);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /Open project/i.test(y.textContent || '')); x && x.click(); });
await new Promise(r => setTimeout(r, 2600));
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /Start building/i.test(y.textContent || '')); x && x.click(); });
await new Promise(r => setTimeout(r, 1200));
await p.evaluate(() => { const x = document.querySelector('button[aria-label="Show components panel"]'); x && x.click(); });
await new Promise(r => setTimeout(r, 500));
const before = await p.evaluate(() => {
  const l = document.querySelector('aside[aria-label="Project controls"]');
  const r = document.querySelector('aside[aria-label="Properties"]');
  return { left: l ? Math.round(l.getBoundingClientRect().width) : null, right: r ? Math.round(r.getBoundingClientRect().width) : null,
    deadSearch: !!document.querySelector('header input[placeholder*="Search anything"]'), bell: !!document.querySelector('button[aria-label="Notifications"]'),
    handles: document.querySelectorAll('[role="separator"]').length };
});
console.log('before', JSON.stringify(before));
// drag the left handle 90px to the right
const h = await p.$('aside[aria-label="Project controls"] [role="separator"]');
if (h) {
  const box = await h.boundingBox();
  await p.mouse.move(box.x + 2, box.y + 200);
  await p.mouse.down();
  await p.mouse.move(box.x + 92, box.y + 200, { steps: 8 });
  await p.mouse.up();
}
await new Promise(r => setTimeout(r, 500));
const after = await p.evaluate(() => {
  const l = document.querySelector('aside[aria-label="Project controls"]');
  const r = document.querySelector('aside[aria-label="Properties"]');
  return { left: l ? Math.round(l.getBoundingClientRect().width) : null, right: r ? Math.round(r.getBoundingClientRect().width) : null, saved: window.localStorage.getItem('sdex.left.w') };
});
console.log('after', JSON.stringify(after));
await p.screenshot({ path: '/downloads/rs-resized.png' });
await b.close();
console.log('ok');
