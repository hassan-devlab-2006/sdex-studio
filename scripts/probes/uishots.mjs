import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1000 });
await p.goto('http://localhost:3100', { waitUntil: 'domcontentloaded', timeout: 45000 }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(1000);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(1800);
const handles = await p.$$('input');
for (const h of handles) { const ph = await h.evaluate(e=>e.placeholder||''); const vis = await h.evaluate(e=>!!e.offsetParent); if (vis && ph.startsWith('Search')) { await h.type('Eurostar'); break; } }
await sl(1200);
await p.evaluate(() => { const c=[...document.querySelectorAll('[role=button]')].find(e=>/Start from this/.test(e.textContent||'')); if(c) c.click(); });
await sl(2500);
await p.screenshot({path:'/downloads/xui1-header-try.png'});
const tryBtn = await p.$('[data-testid="try-toggle"]');
if (tryBtn) { await tryBtn.click(); await sl(900); await p.screenshot({path:'/downloads/xui2-try-on.png'}); await tryBtn.click(); await sl(600); }
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/^preview$/i.test((e.textContent||'').trim())); if(t) t.click(); });
await sl(2500);
await p.screenshot({path:'/downloads/xui3-preview-close.png'});
await p.setViewport({ width: 390, height: 844 }); await sl(900);
await p.screenshot({path:'/downloads/xui4-preview-mobile.png'});
console.log('done');
await b.close();
