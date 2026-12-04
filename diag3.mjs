import fs from 'node:fs';
import pptr from 'puppeteer-core';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const url = fs.readFileSync('/tmp/pv5.txt','utf8').trim();
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
await p.goto(url, { waitUntil: 'networkidle2' });
await sleep(800);
const info = await p.evaluate(() => {
  const out = [];
  const all = [...document.querySelectorAll('div,a,span')];
  const holder = all.find((e) => (e.textContent || '').includes('item-0') && (e.textContent || '').includes('done') && e.children.length > 3);
  if (holder) {
    const cs = getComputedStyle(holder);
    const r = holder.getBoundingClientRect();
    out.push({ tag: holder.tagName, pos: cs.position, top: cs.top, bottom: cs.bottom, z: cs.zIndex, rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], parent: holder.parentElement?.tagName });
  }
  const html = document.documentElement.outerHTML;
  out.push({ hasFixedBar: /position:fixed;left:50%;bottom:14px/.test(html), countItem0: (html.match(/item-0/g) || []).length });
  return out;
});
console.log(JSON.stringify(info, null, 1));
await b.close();
