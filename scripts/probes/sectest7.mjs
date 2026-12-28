import puppeteer from 'puppeteer-core';
const url = 'https://sdex-studio.vercel.app';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--user-data-dir=/tmp/chrome-b'] });
const p = (await b.pages())[0];
await p.setViewport({ width: 1440, height: 900 });
await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
await new Promise(r=>setTimeout(r,6000));
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); });
await new Promise(r=>setTimeout(r,700));
console.log('B localStorage keys:', await p.evaluate(() => Object.keys(localStorage).join(', ')));
const markerAnywhere = await p.evaluate(() => document.body.innerText.includes('ZZALPHA'));
console.log('B sees marker on home:', markerAnywhere);
// Projects tab
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^projects/i.test((e.textContent||'').trim())); if(t) t.click(); });
await new Promise(r=>setTimeout(r,1500));
const projText = await p.evaluate(() => document.body.innerText.slice(0,600));
console.log('B projects view has No projects yet:', /no projects yet/i.test(projText));
await p.screenshot({ path: '/downloads/sec-b-projects.png' });
// Open Blaze Pizza template in B: must show ORIGINAL hero (library integrity)
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); });
await new Promise(r=>setTimeout(r,2500));
await p.evaluate(() => { const card=[...document.querySelectorAll('[role=button]')].find(e=>/blaze pizza/i.test(e.textContent||'')); if(card) card.click(); });
await new Promise(r=>setTimeout(r,3500));
const hero = await p.evaluate(() => ({ orig: document.body.innerText.includes('START SPREADING'), marker: document.body.innerText.includes('ZZALPHA') }));
console.log('B template hero original:', JSON.stringify(hero));
await p.screenshot({ path: '/downloads/sec-b-blaze.png' });
await b.close();
