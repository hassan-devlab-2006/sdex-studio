import puppeteer from 'puppeteer-core';
const BASE = 'https://sdex-studio.vercel.app';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1000 });
await p.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 45000 }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(1000);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(1800);
const i = await p.$('input[placeholder="Search templates"]'); await i.type('Chick-fil-A'); await sl(1200);
await p.evaluate(() => { const c=[...document.querySelectorAll('[role=button]')].find(e=>/Start from this/.test(e.textContent||'')); if(c) c.click(); }); await sl(2500);
const res = await p.evaluate(() => {
  const el = [...document.querySelectorAll('.pointer-events-none')].find((e) => e.className.includes('opacity-60'));
  if (!el) return null;
  const cs = getComputedStyle(el);
  const par = el.parentElement;
  return {
    cls: el.className, z: cs.zIndex, bgImg: cs.backgroundImage.slice(0, 200), inner: el.innerHTML.slice(0, 300),
    parentCls: (par.className || '').toString().slice(0, 80),
    nextSibling: el.nextElementSibling ? el.nextElementSibling.className.toString().slice(0, 80) : null,
    rect: el.getBoundingClientRect().toJSON(),
  };
});
console.log(JSON.stringify(res, null, 1));
await b.close();
