import puppeteer from 'puppeteer-core';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 950 });
await p.goto('https://sdex-studio.vercel.app', { waitUntil: 'networkidle2', timeout: 90000 });
await sleep(3000);
const r = await p.evaluate(() => {
  const hits = [];
  for (const el of document.querySelectorAll('*')) {
    const t = (el.textContent || '').trim();
    if (/^Templates\s*·?\s*\d*$/.test(t) && el.children.length <= 3) hits.push({ tag: el.tagName, cls: el.className.slice(0, 60), t });
  }
  const target = hits[hits.length - 1];
  if (target) { const el = [...document.querySelectorAll(target.tag)].find(e => (e.textContent||'').trim() === target.t); el.click(); }
  return hits;
});
console.log(JSON.stringify(r).slice(0, 600));
await sleep(2500);
console.log('inputs', await p.evaluate(() => [...document.querySelectorAll('input')].map(i => i.placeholder)));
await p.screenshot({ path: '/downloads/live-templates-panel.png' });
await b.close();
