import fs from 'node:fs';
import pptr from 'puppeteer-core';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const url = fs.readFileSync('/tmp/v2_url.txt', 'utf8').trim();
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 1000 });
await p.goto(url, { waitUntil: 'networkidle2' });
await sleep(1200);
const info = await p.evaluate(() => ({ title: document.title, h: document.body.scrollHeight }));
console.log('PAGE', JSON.stringify(info));
await p.screenshot({ path: '/downloads/nav-clean.png' });
await p.evaluate(() => window.scrollTo(0, 1100));
await sleep(600);
await p.screenshot({ path: '/downloads/nav-clean-mid.png' });
// find stray view labels rendered as text near the top of the features band
const stray = await p.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll('*')) {
    const t = (el.textContent || '').trim();
    if (/^item-\d$/.test(t) && el.children.length === 0) {
      const r = el.getBoundingClientRect();
      out.push({ t, x: Math.round(r.x), y: Math.round(r.y + window.scrollY), w: Math.round(r.width) });
    }
  }
  return out.slice(0, 8);
});
console.log('STRAY_LABELS', JSON.stringify(stray));
await b.close();
