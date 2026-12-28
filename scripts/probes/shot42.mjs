import fs from 'node:fs';
import pptr from 'puppeteer-core';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const url = fs.readFileSync('/tmp/pv6.txt','utf8').trim();
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
const r = await p.goto(url, { waitUntil: 'networkidle2' });
await sleep(900);
const bar = await p.evaluate(() => {
  const d = document.querySelector('details');
  const cs = d ? getComputedStyle(d) : null;
  const rect = d ? d.getBoundingClientRect() : null;
  return { hasDetails: !!d, text: d ? (d.textContent||'').trim().slice(0,80) : null, pos: cs?.position, rect: rect ? [Math.round(rect.x),Math.round(rect.y),Math.round(rect.width),Math.round(rect.height)] : null, itemChips: document.body.innerText.match(/item-\d/g)?.length ?? 0 };
});
console.log(r.status(), JSON.stringify(bar));
// 1) viewport at top
await p.screenshot({ path: '/downloads/pill-after-top.png' });
// 2) scroll so the "What you can do" band is mid-viewport
const y = await p.evaluate(() => { const el = [...document.querySelectorAll('h2,h3,div')].find(e => (e.textContent||'').trim() === 'What you can do'); return el ? Math.round(el.getBoundingClientRect().top + window.scrollY - 120) : 0; });
await p.evaluate((yy) => window.scrollTo(0, yy), y);
await sleep(600);
await p.screenshot({ path: '/downloads/pill-after-features.png' });
// 3) open the screens control
await p.evaluate(() => { const d = document.querySelector('details'); if (d) d.open = true; });
await sleep(400);
await p.screenshot({ path: '/downloads/pill-after-switcher.png' });
await b.close();
