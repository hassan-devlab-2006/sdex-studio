import puppeteer from 'puppeteer-core';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 950 });
const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto('https://sdex-studio.vercel.app', { waitUntil: 'domcontentloaded', timeout: 60000 });
await sleep(4000);
await p.evaluate(() => { const el = [...document.querySelectorAll('button')].find(e => /Start building/.test(e.innerText)); if (el) el.click(); });
await sleep(1000);
const tabs = await p.evaluate(() => [...document.querySelectorAll('*')].filter(e => e.children.length === 0 && /^Templates/.test(e.textContent.trim())).map(e => e.textContent.trim()));
console.log('TABS', JSON.stringify(tabs));
await p.evaluate(() => {
  const hits = [];
  for (const el of document.querySelectorAll('*')) { if (/^Templates\s*·?\s*\d*$/.test((el.textContent||'').trim()) && el.children.length <= 3) hits.push(el); }
  const el = hits[hits.length - 1]; if (el) el.click();
});
await sleep(2200);
const setSearch = async (n) => p.evaluate((n) => {
  const inp = [...document.querySelectorAll('input')].find(i => i.placeholder.startsWith('Search') && !/components|projects|anything/i.test(i.placeholder));
  if (!inp) return false;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(inp, n); inp.dispatchEvent(new Event('input', { bubbles: true })); return true;
}, n);
for (const [name, fam] of [['Spotify','media'],['Discord','chat']]) {
  await setSearch(name); await sleep(1500);
  const cards = await p.evaluate(() => [...document.querySelectorAll('[role="button"]')].map(e => (e.innerText||'').split('\n').filter(Boolean).slice(0,2).join(' / ')).filter(Boolean));
  console.log(fam, name, JSON.stringify(cards).slice(0,140));
  await p.screenshot({ path: `/downloads/lib-${fam}.png`, clip: { x: 0, y: 100, width: 760, height: 760 } });
  if (fam === 'media') { await p.evaluate(() => { const c = [...document.querySelectorAll('[role="button"]')][0]; if (c) c.click(); }); await sleep(3000); await p.screenshot({ path: '/downloads/live-media-open.png' }); }
}
console.log('errs', errs.length, errs.slice(0,2));
await b.close();
