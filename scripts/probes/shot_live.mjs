import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const url = 'https://sdex-studio.vercel.app';
// phone-width: All view with sections
let p = await b.newPage();
await p.setViewport({ width: 400, height: 844 });
await p.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/templates/i.test(e.textContent||'')); if(t) t.click(); });
await new Promise(r=>setTimeout(r,2500));
await p.screenshot({ path: '/downloads/live-phone-all.png' });
const info = await p.evaluate(() => ({
  sections: [...document.querySelectorAll('section h2')].map(h=>h.textContent.trim()),
  cards: document.querySelectorAll('[data-testid=tpl-card], .grid section [role=button]').length,
}));
console.log('ALL VIEW:', JSON.stringify(info));
// one chip selected (Cafes if present else first chip)
const chips = await p.evaluate(() => [...document.querySelectorAll('nav button, [data-testid=tpl-chips] button')].map(e=>e.textContent.trim()));
console.log('CHIPS:', JSON.stringify(chips));
await p.evaluate(() => { const c=[...document.querySelectorAll('button')].find(e=>/^cafes/i.test(e.textContent||'')); if(c) c.click(); });
await new Promise(r=>setTimeout(r,1500));
await p.screenshot({ path: '/downloads/live-phone-cafes.png' });
await p.close();
// desktop: fastfood + restaurants cards
p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
await p.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/templates/i.test(e.textContent||'')); if(t) t.click(); });
await new Promise(r=>setTimeout(r,2500));
await p.screenshot({ path: '/downloads/live-desk-all.png' });
await b.close();
console.log('done');
