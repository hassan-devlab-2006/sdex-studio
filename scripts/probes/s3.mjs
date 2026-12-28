import puppeteer from 'puppeteer-core';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 950 });
await p.goto('https://sdex-studio.vercel.app', { waitUntil: 'domcontentloaded', timeout: 60000 });
await sleep(3500);
await p.evaluate(() => { const el = [...document.querySelectorAll('button')].find(e => /Start building/.test(e.innerText)); if (el) el.click(); });
await sleep(800);
await p.evaluate(() => { const hits = []; for (const el of document.querySelectorAll('*')) { if (/^Templates\s*·?\s*\d*$/.test((el.textContent||'').trim()) && el.children.length <= 3) hits.push(el); } const el = hits[hits.length - 1]; if (el) el.click(); });
await sleep(2000);
const setSearch = async (n) => p.evaluate((n) => {
  const inp = [...document.querySelectorAll('input')].find(i => i.placeholder.startsWith('Search') && !/components|projects|anything/i.test(i.placeholder));
  if (!inp) return false;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(inp, n); inp.dispatchEvent(new Event('input', { bubbles: true })); return true;
}, n);
for (const [n, tag] of [['Bluesky','social'],['Spotify','media'],['McDonald','food'],['Jumia','shop'],['Wise','fintech'],['Premier Inn','booking'],['Codecademy','learn'],['Discord','chat']]) {
  await setSearch(n); await sleep(1300);
  const subs = await p.evaluate(() => [...document.querySelectorAll('[role="button"]')].map(e => { const l=(e.innerText||'').split('\n').filter(Boolean); return l.slice(-2).join(' | '); }).filter(Boolean).slice(0,2));
  console.log(tag, JSON.stringify(subs).slice(0,180));
  await p.screenshot({ path: `/downloads/card-${tag}.png`, clip: { x: 0, y: 100, width: 760, height: 420 } });
}
await b.close();
