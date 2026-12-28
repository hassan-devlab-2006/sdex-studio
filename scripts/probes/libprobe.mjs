import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1000 });
await p.goto('https://sdex-studio.vercel.app', { waitUntil: 'domcontentloaded', timeout: 45000 }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(1000);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(1800);
const i = await p.$('input[placeholder="Search templates"]'); await i.type('Chick-fil-A'); await sl(1500);
await p.screenshot({ path: '/tmp/lib-cfa.png' });
// also hover the card to reveal any overlay
const card = await p.evaluate(() => { const el=[...document.querySelectorAll('*')].find(e=>e.children.length&&/Chick-fil-A/.test(e.textContent||'')&&(e.textContent||'').length<60); if(!el) return null; const bb=el.getBoundingClientRect(); return {x:bb.x,y:bb.y,w:bb.width,h:bb.height}; });
console.log(JSON.stringify(card));
await b.close();
