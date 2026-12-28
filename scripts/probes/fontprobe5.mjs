import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1600 });
await p.goto('http://localhost:3100', { waitUntil: 'domcontentloaded' }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(800);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(5000);
const r = await p.evaluate(() => {
  const cards=[...document.querySelectorAll('.forge-keep')];
  const out=cards.slice(0,10).map(k=>{
    const els=[...k.querySelectorAll('*')].filter(e=>e.children.length===0&&(e.textContent||'').trim().length>3);
    els.sort((a,b)=>parseFloat(getComputedStyle(b).fontSize)-parseFloat(getComputedStyle(a).fontSize));
    const h=els[0]; if(!h) return null;
    const ff=getComputedStyle(h).fontFamily;
    const first=ff.split(',')[0].replace(/["']/g,'').trim();
    return {t:(h.textContent||'').trim().slice(0,20), first, loaded:document.fonts.check('16px "'+first+'"')};
  });
  const links=[...document.head.querySelectorAll('[data-forge-font]')].map(e=>e.dataset.forgeFont);
  return {cards:out.length, fontLinkCount:links.length, links:links.slice(0,15), sample:out};
});
console.log(JSON.stringify(r,null,1));
await b.close();
