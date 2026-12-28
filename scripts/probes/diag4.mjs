import fs from 'node:fs';
import pptr from 'puppeteer-core';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const code = fs.readFileSync('/tmp/last-code.txt','utf8').trim();
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
p.on('console', m => { const t = m.text(); if (t.startsWith('DND')) console.log(t); });
await p.goto('https://sdex-studio.vercel.app/', { waitUntil: 'networkidle2' });
await p.evaluate((c) => localStorage.setItem('sdex.codes', JSON.stringify([c])), code);
await p.goto('https://sdex-studio.vercel.app/edit', { waitUntil: 'networkidle2' });
await sleep(3000);
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(b=>/Layers/i.test(b.textContent)); if(el) el.click(); });
await sleep(1200);
const info = await p.evaluate(() => {
  const hs = [...document.querySelectorAll('[aria-label^="Drag "]')];
  const out = hs.slice(0,6).map(h => {
    const r = h.getBoundingClientRect();
    const cx = r.x + r.width/2, cy = r.y + r.height/2;
    const top = document.elementFromPoint(cx, cy);
    const cs = getComputedStyle(h);
    return { label: h.getAttribute('aria-label'), rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
      topTag: top ? top.tagName + '.' + (top.className||'').toString().slice(0,30) : null,
      isSelf: top === h, pe: cs.pointerEvents, role: h.getAttribute('role'), tab: h.getAttribute('tabindex') };
  });
  return { count: hs.length, out };
});
console.log('DND handles', JSON.stringify(info, null, 1));
await b.close();
