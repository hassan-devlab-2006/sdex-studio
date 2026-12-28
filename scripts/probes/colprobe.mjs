// Reproduce accent tint: read computed colours of hero CTA + nav button in the Studio preview.
import puppeteer from 'puppeteer-core';
const name = process.argv[2] || 'Chick-fil-A';
const BASE = process.env.BASE || 'http://localhost:3100';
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
  const r = document.querySelector('.forge-canvas-root'); if (!r) return null;
  const out = [];
  for (const e of r.querySelectorAll('[data-forge-id]')) {
    const cs = getComputedStyle(e);
    const bg = cs.backgroundColor;
    if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'rgb(255, 255, 255)') {
      const t = (e.innerText || '').trim().slice(0, 24);
      const bb = e.getBoundingClientRect();
      if (bb.height > 20 && bb.height < 90 && t && t.length < 25 && !t.includes('\n')) out.push({ t, bg, inline: e.style.background || e.style.backgroundColor || '' });
    }
  }
  return out.slice(0, 12);
});
console.log(JSON.stringify(res, null, 1));
await b.close();
