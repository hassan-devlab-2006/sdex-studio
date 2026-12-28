import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1000 });
await p.goto('http://localhost:3100', { waitUntil: 'domcontentloaded' }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(800);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(4000);
const r = await p.evaluate(() => {
  const links=[...document.head.querySelectorAll('[data-forge-font]')].map(e=>e.dataset.forgeFont);
  const cards=[...document.querySelectorAll('.forge-keep')];
  const sample=cards.slice(0,5).map(k=>{
    const els=[...k.querySelectorAll('*')].filter(e=>e.children.length===0&&(e.textContent||'').trim().length>3);
    els.sort((a,b)=>parseFloat(getComputedStyle(b).fontSize)-parseFloat(getComputedStyle(a).fontSize));
    const h=els[0];
    return h?{t:(h.textContent||'').trim().slice(0,24), ff:getComputedStyle(h).fontFamily.slice(0,50)}:null;
  });
  return {fontCount:links.length, fonts:links.slice(0,12), sample};
});
console.log(JSON.stringify(r,null,1));
await b.close();
