import fs from 'node:fs';
import pptr from 'puppeteer-core';
const code = fs.readFileSync('/tmp/last-code.txt', 'utf8').trim();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 1000 });
const clickRe = async (src) => p.evaluate((s) => {
  const r = new RegExp(s, 'i');
  const el = [...document.querySelectorAll('button,a,[role="tab"]')].find(y => r.test((y.textContent || '').trim()));
  if (el) { el.click(); return (el.textContent||'').trim().slice(0,30); } return null;
}, src);
const dismiss = async () => {
  const r = await p.evaluate(() => {
    const el = [...document.querySelectorAll('button')].find(y => /Start building/i.test(y.textContent || ''));
    if (el) { el.click(); return true; } return false;
  });
  await sleep(700); return r;
};
await p.goto('https://sdex-studio.vercel.app/', { waitUntil: 'networkidle2' });
await sleep(1400);
console.log('coach dismissed', await dismiss());
await sleep(600);
await p.screenshot({ path: '/downloads/align-before-projects.png', fullPage: true });
console.log('projects', await p.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth })));
console.log('templates', await clickRe('^Templates\\b'));
await sleep(1100);
await p.screenshot({ path: '/downloads/align-before-templates.png', fullPage: true });
console.log('templates overflow', await p.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, clientW: document.documentElement.clientWidth })));
await b.close();
console.log('done');
