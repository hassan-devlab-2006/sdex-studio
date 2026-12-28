import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--user-data-dir=/tmp/chrome-s'] });
const p = (await b.pages())[0];
await p.setViewport({ width: 1440, height: 900 });
await p.goto('https://sdex-studio.vercel.app', { waitUntil: 'domcontentloaded', timeout: 45000 });
await new Promise(r=>setTimeout(r,6000));
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); });
await new Promise(r=>setTimeout(r,700));
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); });
await new Promise(r=>setTimeout(r,2500));
await p.evaluate(() => { const c=[...document.querySelectorAll('button')].find(e=>/^restaurants/i.test((e.textContent||'').trim())); if(c) c.click(); });
await new Promise(r=>setTimeout(r,2000));
await p.screenshot({ path: '/downloads/rest-b456.png' });
await p.mouse.move(700,500); for (let i=0;i<10;i++){ await p.mouse.wheel({deltaY:400}); await new Promise(r=>setTimeout(r,120)); }
await new Promise(r=>setTimeout(r,800));
await p.screenshot({ path: '/downloads/rest-b456-2.png' });
const counts = await p.evaluate(() => [...document.querySelectorAll('button')].filter(e=>/^(All|Fast food|Restaurants|Cafes|Social)\s*\d+/.test((e.textContent||'').trim())).map(e=>e.textContent.trim()));
console.log(JSON.stringify(counts));
await b.close();
