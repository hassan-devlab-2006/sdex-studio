import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1000 });
await p.goto('http://localhost:3100', { waitUntil: 'domcontentloaded' }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(800);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(1800);
const handles = await p.$$('input');
for (const h of handles) { const ph = await h.evaluate(e=>e.placeholder||''); const vis = await h.evaluate(e=>!!e.offsetParent); if (vis && ph.startsWith('Search')) { await h.type('mubi'); break; } }
await sl(1500);
const gal = await p.evaluate(() => {
  const card=[...document.querySelectorAll('*')].find(e=>e.children.length&&/^mubi$/i.test((e.textContent||'').trim().slice(0,20)));
  const keep=document.querySelector('.forge-keep');
  if(!keep) return {err:'no .forge-keep'};
  const hs=[...keep.querySelectorAll('h1,h2,h3')].slice(0,5);
  return {cardText:(keep.textContent||'').slice(0,60), hs: hs.map(h=>({tag:h.tagName,t:(h.textContent||'').slice(0,30), inline:(h.style.fontFamily||'').slice(0,60), ff:getComputedStyle(h).fontFamily.slice(0,80)}))};
});
console.log('mubi gallery:', JSON.stringify(gal,null,1));
const fonts = await p.evaluate(() => [...document.head.querySelectorAll('[data-forge-font]')].map(e=>e.dataset.forgeFont));
console.log('loaded forge fonts count:', fonts.length, 'sample:', fonts.slice(0,8));
await b.close();
