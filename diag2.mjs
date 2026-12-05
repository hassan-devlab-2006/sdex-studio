import fs from 'node:fs';
import pptr from 'puppeteer-core';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const url = fs.readFileSync('/tmp/pv4.txt','utf8').trim();
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
await p.goto(url, { waitUntil: 'networkidle2' });
await sleep(1000);
const info = await p.evaluate(() => {
  const hits = [];
  const walk = (n) => { if (n.nodeType === 3 && /linear/i.test(n.textContent||'')) hits.push((n.parentElement?.tagName||'')+':'+(n.textContent||'').trim().slice(0,30)); n.childNodes.forEach(walk); };
  walk(document.body);
  const imgs = [...document.querySelectorAll('img')].map(i => (i.getAttribute('src')||'').slice(0,60));
  return { linearText: hits.slice(0,8), imgs: imgs.slice(0,6) };
});
console.log(JSON.stringify(info));
await p.screenshot({ path: '/downloads/diag-features.png', clip: { x: 0, y: 700, width: 1440, height: 420 } });
await b.close();
