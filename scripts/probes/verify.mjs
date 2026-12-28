import puppeteer from 'puppeteer-core';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 950 });
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('https://sdex-studio.vercel.app', { waitUntil: 'networkidle2', timeout: 90000 });
await sleep(3000);
// open Templates panel
await p.evaluate(() => { const el = [...document.querySelectorAll('*')].find(e => e.children.length === 0 && /^Templates$/.test(e.textContent.trim())); if (el) el.click(); });
await sleep(2000);
const brands = [['Bluesky','social'],['Wise','fintech'],['Premier Inn','booking'],['Jumia','shop'],['Codecademy','learn']];
for (const [name, fam] of brands) {
  const inp = await p.$('input[placeholder="Search templates"]');
  if (!inp) { console.log(fam, 'NO SEARCH INPUT'); break; }
  await inp.click({ clickCount: 3 }); await inp.type(name); await sleep(1500);
  const cards = await p.evaluate((n) => [...document.querySelectorAll('[role="button"]')].filter(e => e.innerText && e.innerText.toLowerCase().includes(n.toLowerCase())).length, name);
  console.log(fam, name, 'cards', cards);
  await p.evaluate((n) => { const c = [...document.querySelectorAll('[role="button"]')].find(e => e.innerText && e.innerText.toLowerCase().includes(n.toLowerCase())); if (c) c.click(); }, name);
  await sleep(2500);
  await p.screenshot({ path: `/downloads/live-${fam}.png` });
}
console.log('errs', errs.length, errs.slice(0, 2));
await b.close();
