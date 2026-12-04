import fs from 'node:fs';
import pptr from 'puppeteer-core';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const url = fs.readFileSync('/tmp/k_url.txt', 'utf8').trim();
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
await p.goto(url, { waitUntil: 'networkidle2' });
await sleep(1200);
const info = await p.evaluate(() => ({ title: document.title, h: document.body.scrollHeight, text: (document.body.innerText || '').slice(0, 300) }));
console.log('PAGE', JSON.stringify(info).slice(0, 600));
await p.screenshot({ path: '/downloads/kestrel-home.png' });
// look for the chat input area
const chat = await p.evaluate(() => {
  const el = [...document.querySelectorAll('input,textarea,[contenteditable="true"]')].map(e => {
    const r = e.getBoundingClientRect();
    return { tag: e.tagName, ph: e.getAttribute('placeholder') || '', y: Math.round(r.y + window.scrollY), x: Math.round(r.x), w: Math.round(r.width) };
  });
  return el.slice(0, 8);
});
console.log('INPUTS', JSON.stringify(chat));
const brandHits = await p.evaluate(() => {
  const t = document.body.innerText || '';
  return { claude: (t.match(/claude/gi) || []).length, kestrel: (t.match(/kestrel/gi) || []).length };
});
console.log('BRAND', JSON.stringify(brandHits));
await b.close();
