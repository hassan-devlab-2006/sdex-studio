import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1000 });
await p.goto('http://localhost:3100', { waitUntil: 'domcontentloaded' }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(800);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(1800);
const handles = await p.$$('input');
for (const h of handles) { const ph = await h.evaluate(e=>e.placeholder||''); const vis = await h.evaluate(e=>!!e.offsetParent); if (vis && ph.startsWith('Search')) { await h.type('Mubi'); break; } }
await sl(1500);
// gallery thumb: inspect fonts of headings inside the template card preview
const gal = await p.evaluate(() => {
  const hs=[...document.querySelectorAll('.forge-keep h1, .forge-keep h2')].slice(0,4);
  return hs.map(h=>({t:(h.textContent||'').slice(0,28), ff:getComputedStyle(h).fontFamily.slice(0,90), rendered:document.fonts.check('16px Riforma')}));
});
console.log('gallery:', JSON.stringify(gal,null,1));
await p.evaluate(() => { const c=[...document.querySelectorAll('[role=button]')].find(e=>/Start from this/.test(e.textContent||'')); if(c) c.click(); });
await sl(3000);
const canv = await p.evaluate(() => {
  const hs=[...document.querySelectorAll('.forge-canvas-root h1, .forge-canvas-root h2')].slice(0,4);
  return hs.map(h=>({t:(h.textContent||'').slice(0,28), ff:getComputedStyle(h).fontFamily.slice(0,90)}));
});
console.log('canvas:', JSON.stringify(canv,null,1));
await b.close();
