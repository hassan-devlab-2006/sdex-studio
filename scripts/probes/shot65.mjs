import fs from 'node:fs';
import pptr from 'puppeteer-core';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const url = fs.readFileSync('/tmp/k_url.txt', 'utf8').trim();
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
await p.goto(url, { waitUntil: 'networkidle2' });
await sleep(1300);
const hide = () => p.evaluate(() => {
  for (const el of document.querySelectorAll('body *')) {
    const cs = getComputedStyle(el);
    const t = el.textContent || '';
    if (cs.position === 'fixed' && /Home/.test(t) && /(About|Login|Pricing)/.test(t)) el.style.display = 'none';
  }
});
await p.evaluate(() => { const el = [...document.querySelectorAll('a,button')].find(e => /^About$/i.test((e.textContent || '').trim())); if (el) el.click(); });
await sleep(1000);
await hide();
await p.screenshot({ path: '/downloads/kestrel-about.png' });
const t = await p.evaluate(() => ({ h: document.body.scrollHeight, text: (document.body.innerText || '').slice(0, 400).replace(/\n+/g, ' | ') }));
console.log(JSON.stringify(t).slice(0, 600));
await b.close();
