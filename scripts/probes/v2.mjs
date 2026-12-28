import puppeteer from 'puppeteer-core';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 950 });
await p.goto('https://sdex-studio.vercel.app', { waitUntil: 'networkidle2', timeout: 90000 });
await sleep(3000);
const clicks = await p.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll('button,a,[role="button"],li,div,span')) {
    const t = (el.textContent || '').trim();
    if (t === 'Templates') { el.click(); out.push(el.tagName + ':' + el.className.slice(0, 40)); }
  }
  return out;
});
console.log('clicked', clicks.length, clicks.slice(0, 3));
await sleep(2500);
console.log('inputs', await p.evaluate(() => [...document.querySelectorAll('input')].map(i => i.placeholder)));
console.log('body', (await p.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ').slice(0, 700));
await p.screenshot({ path: '/downloads/live-templates-panel.png' });
await b.close();
