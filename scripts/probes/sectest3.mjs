import puppeteer from 'puppeteer-core';
const url = 'https://sdex-studio.vercel.app';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--user-data-dir=/tmp/chrome-a'] });
const p = (await b.pages())[0];
await p.setViewport({ width: 1440, height: 900 });
await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
await new Promise(r=>setTimeout(r,6000));
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); });
await new Promise(r=>setTimeout(r,700));
const tab = await p.evaluate(() => {
  const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^projects/i.test((e.textContent||'').trim()));
  if(t){ t.click(); return true; } return false;
});
console.log('projects tab:', tab);
await new Promise(r=>setTimeout(r,1800));
const opened = await p.evaluate(() => {
  const card=[...document.querySelectorAll('[role=button]')].find(e=>/blaze pizza/i.test(e.textContent||''));
  if(card){ card.click(); return true; } return false;
});
console.log('reopened project:', opened);
await new Promise(r=>setTimeout(r,3500));
const clicked = await p.evaluate(() => {
  const els=[...document.querySelectorAll('*')].filter(e=>e.children.length===0 && /START SPREADING/i.test(e.textContent||''));
  if(els.length){ els[0].click(); return true; } return false;
});
console.log('clicked hero text:', clicked);
await new Promise(r=>setTimeout(r,1200));
// inspect the properties/popup inputs now visible
const inputs = await p.evaluate(() => [...document.querySelectorAll('input,textarea')].map(e=>({ph:e.placeholder||'',val:(e.value||'').slice(0,40)})).filter(x=>x.val||x.ph).slice(0,12));
console.log('inputs:', JSON.stringify(inputs));
await b.close();
