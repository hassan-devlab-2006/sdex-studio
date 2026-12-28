import fs from 'node:fs';
import pptr from 'puppeteer-core';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const url = fs.readFileSync('/tmp/k_url.txt', 'utf8').trim();
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
await p.goto(url, { waitUntil: 'networkidle2' });
await sleep(1300);
await p.evaluate(() => {
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    const t = el.textContent || '';
    if (cs.position === 'fixed' && /Home/.test(t) && /(About|Login|Pricing)/.test(t)) el.style.display = 'none';
  }
});
await sleep(300);
await p.screenshot({ path: '/downloads/kestrel-chat.png' });
await b.close();
console.log('ok');
