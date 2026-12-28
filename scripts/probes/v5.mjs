import puppeteer from 'puppeteer-core';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 950 });
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('https://sdex-studio.vercel.app', { waitUntil: 'networkidle2', timeout: 90000 });
await sleep(3500);
await p.evaluate(() => {
  const hits = [];
  for (const el of document.querySelectorAll('*')) { if (/^Templates\s*·?\s*\d*$/.test((el.textContent||'').trim()) && el.children.length <= 3) hits.push(el); }
  const el = hits[hits.length - 1]; if (el) el.click();
});
await sleep(2500);
const setSearch = async (n) => p.evaluate((n) => {
  const inp = [...document.querySelectorAll('input')].find(i => i.placeholder.startsWith('Search') && !/components|projects|anything/i.test(i.placeholder));
  if (!inp) return 'none';
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(inp, n); inp.dispatchEvent(new Event('input', { bubbles: true }));
  return inp.placeholder.trim();
}, n);
console.log('search field', await setSearch('Bluesky'));
const brands = [['Bluesky','social'],['Wise','fintech'],['Premier Inn','booking'],['Jumia','shop'],['Codecademy','learn'],['McDonald','fastfood']];
for (const [name, fam] of brands) {
  await setSearch(name); await sleep(1800);
  const cards = await p.evaluate((n) => [...document.querySelectorAll('[role="button"]')].filter(e => (e.innerText||'').toLowerCase().includes(n.toLowerCase())).map(e => e.innerText.split('\n')[0]), name);
  await p.evaluate((n) => { const c = [...document.querySelectorAll('[role="button"]')].find(e => (e.innerText||'').toLowerCase().includes(n.toLowerCase())); if (c) c.click(); }, name);
  await sleep(2600);
  await p.screenshot({ path: `/downloads/live-${fam}.png` });
  console.log(fam, name, JSON.stringify(cards).slice(0, 160));
}
console.log('errs', errs.length, errs.slice(0,2));
await b.close();
