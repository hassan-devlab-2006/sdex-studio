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
  const keep=document.querySelector('.forge-keep');
  const els=[...keep.querySelectorAll('*')].filter(e=>e.children.length===0 && (e.textContent||'').trim().length>3);
  els.sort((a,b)=>parseFloat(getComputedStyle(b).fontSize)-parseFloat(getComputedStyle(a).fontSize));
  return els.slice(0,6).map(e=>({t:(e.textContent||'').trim().slice(0,30), size:getComputedStyle(e).fontSize, inline:(e.style.fontFamily||'(none)').slice(0,70), ff:getComputedStyle(e).fontFamily.slice(0,70)}));
});
console.log(JSON.stringify(gal,null,1));
await b.close();
