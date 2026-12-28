import puppeteer from 'puppeteer-core';
const url = 'https://sdex-studio.vercel.app';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--user-data-dir=/tmp/chrome-a'] });
const p = (await b.pages())[0];
await p.setViewport({ width: 1440, height: 900 });
await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
await new Promise(r=>setTimeout(r,6000));
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); });
await new Promise(r=>setTimeout(r,700));
// open the saved Blaze Pizza project from My projects
const opened = await p.evaluate(() => {
  const card=[...document.querySelectorAll('[role=button]')].find(e=>/blaze pizza/i.test(e.textContent||''));
  if(card){ card.click(); return true; } return false;
});
console.log('reopened project:', opened);
await new Promise(r=>setTimeout(r,3500));
// click the hero text
const clicked = await p.evaluate(() => {
  const els=[...document.querySelectorAll('*')].filter(e=>e.children.length===0 && /START SPREADING/i.test(e.textContent||''));
  if(els.length){ els[0].click(); return true; } return false;
});
console.log('clicked hero text:', clicked);
await new Promise(r=>setTimeout(r,1200));
await p.screenshot({ path: '/downloads/sec-a-selected.png' });
console.log('panel:', (await p.evaluate(() => document.body.innerText.slice(3000,4200))).replace(/\n/g,' | ').slice(0,700));
await b.close();
