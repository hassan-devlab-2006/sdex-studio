import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 1100 });
await p.goto('https://sdex-studio.vercel.app', { waitUntil: 'domcontentloaded', timeout: 45000 }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(1500);
const ok = await p.evaluate(() => { const t=[...document.querySelectorAll('button,a,[role=button]')].find(e=>/^settings$/i.test((e.textContent||'').trim())); if(t){t.click();return true;} return false; }); await sl(1500);
console.log(ok, await p.evaluate(()=>!!document.querySelector('[data-testid=settings-about]')));
await p.screenshot({ path: '/downloads/i-settings.png' }); await b.close();
