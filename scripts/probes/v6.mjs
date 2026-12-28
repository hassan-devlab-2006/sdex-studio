import puppeteer from 'puppeteer-core';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 950 });
const errs = []; p.on('pageerror', e => errs.push(e.message));
const openTemplates = async () => {
  await p.goto('https://sdex-studio.vercel.app', { waitUntil: 'networkidle2', timeout: 90000 });
  await sleep(3000);
  await p.evaluate(() => {
    const hits = [];
    for (const el of document.querySelectorAll('*')) { if (/^Templates\s*·?\s*\d*$/.test((el.textContent||'').trim()) && el.children.length <= 3) hits.push(el); }
    const el = hits[hits.length - 1]; if (el) el.click();
  });
  await sleep(2200);
};
const setSearch = async (n) => p.evaluate((n) => {
  const inp = [...document.querySelectorAll('input')].find(i => i.placeholder.startsWith('Search') && !/components|projects|anything/i.test(i.placeholder));
  if (!inp) return false;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(inp, n); inp.dispatchEvent(new Event('input', { bubbles: true })); return true;
}, n);
await openTemplates();
const chips = await p.evaluate(() => [...document.querySelectorAll('button')].map(b => b.innerText).filter(t => /·/.test(t)));
console.log('CHIPS', JSON.stringify(chips).slice(0, 700));
for (const [name, fam] of [['Bluesky','social'],['Wise','fintech'],['Premier Inn','booking'],['Jumia','shop'],['Codecademy','learn'],['McDonald','fastfood']]) {
  await setSearch(name); await sleep(1600);
  const cards = await p.evaluate(() => [...document.querySelectorAll('[role="button"]')].map(e => (e.innerText||'').split('\n')[0]).filter(Boolean));
  await p.screenshot({ path: `/downloads/live-${fam}.png` });
  console.log(fam, name, JSON.stringify(cards).slice(0, 120));
  if (cards.length) { await p.evaluate(() => { const c = [...document.querySelectorAll('[role="button"]')][0]; if (c) c.click(); }); await sleep(2500); await p.screenshot({ path: `/downloads/live-${fam}-open.png` }); await openTemplates(); }
}
console.log('errs', errs.length, errs.slice(0,2));
await b.close();
