import puppeteer from 'puppeteer-core';
const name = process.argv[2] || 'Chick-fil-A';
const BASE = process.env.BASE || 'https://sdex-studio.vercel.app';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1000 });
await p.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 45000 }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(1000);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(1800);
const i = await p.$('input[placeholder="Search templates"]'); await i.type(name); await sl(1200);
await p.evaluate(() => { const c=[...document.querySelectorAll('[role=button]')].find(e=>/Start from this/.test(e.textContent||'')); if(c) c.click(); }); await sl(2500);
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>/^try it/i.test((e.textContent||'').trim()));t&&t.click()}); await sl(1500);
const res = await p.evaluate(() => {
  const r = document.querySelector('.forge-canvas-root'); const rb = r.getBoundingClientRect();
  const out = [];
  // walk top region elements with non-transparent bg
  for (const e of r.querySelectorAll('[data-forge-id]')) {
    const bb = e.getBoundingClientRect();
    if (bb.top - rb.top > 700) continue;
    const cs = getComputedStyle(e);
    if (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && bb.height > 30)
      out.push({ y: Math.round(bb.top - rb.top), h: Math.round(bb.height), w: Math.round(bb.width), bg: cs.backgroundColor, op: cs.opacity, grad: cs.backgroundImage.slice(0, 90), txt: (e.innerText || '').trim().slice(0, 30) });
  }
  return out.slice(0, 14);
});
console.log(JSON.stringify(res, null, 1));
await p.screenshot({ path: '/tmp/hero-live.png' });
await b.close();
