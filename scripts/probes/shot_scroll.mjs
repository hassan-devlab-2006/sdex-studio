import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const url = 'https://sdex-studio.vercel.app';
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
await p.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); });
await new Promise(r=>setTimeout(r,800));
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); });
await new Promise(r=>setTimeout(r,2500));
async function scrollFeed(px){
  await p.evaluate((px) => {
    const els=[...document.querySelectorAll('main *')].filter(d=>d.scrollHeight>d.clientHeight+100 && d.clientHeight>300);
    const el=els.sort((a,b)=>b.scrollHeight-a.scrollHeight)[0];
    if(el) el.scrollTop += px; else window.scrollBy(0,px);
  }, px);
}
await p.evaluate(() => { const c=[...document.querySelectorAll('button')].find(e=>/^cafes/i.test((e.textContent||'').trim())); if(c) c.click(); });
await new Promise(r=>setTimeout(r,1800));
await scrollFeed(1600);
await new Promise(r=>setTimeout(r,900));
await p.screenshot({ path: '/downloads/r3-cafes-2.png' });
await p.evaluate(() => { const c=[...document.querySelectorAll('button')].find(e=>/^fast food/i.test((e.textContent||'').trim())); if(c) c.click(); });
await new Promise(r=>setTimeout(r,1800));
await scrollFeed(1600);
await new Promise(r=>setTimeout(r,900));
await p.screenshot({ path: '/downloads/v6-fastfood-2.png' });
await b.close(); console.log('done');
