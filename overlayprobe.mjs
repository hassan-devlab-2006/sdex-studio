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
  const r = document.querySelector('.forge-canvas-root');
  // any element overlapping the canvas with pointer-events none and a visible fill?
  const hits = [];
  const rb = r.getBoundingClientRect();
  document.querySelectorAll('body *').forEach((el) => {
    const cs = getComputedStyle(el);
    if (cs.pointerEvents !== 'none') return;
    const bb = el.getBoundingClientRect();
    if (bb.width < 200 || bb.height < 200) return;
    const bg = cs.backgroundColor, op = parseFloat(cs.opacity);
    if ((bg && bg !== 'rgba(0, 0, 0, 0)') || op < 1 || cs.backdropFilter !== 'none' || cs.mixBlendMode !== 'normal' || cs.filter !== 'none')
      hits.push({ cls: (el.className||'').toString().slice(0,80), bg, op, blend: cs.mixBlendMode, filter: cs.filter, bd: cs.backdropFilter });
  });
  // sample the hero band: first tall child of canvas
  let hero = null;
  for (const e of r.querySelectorAll('[data-forge-id]')) {
    const bb = e.getBoundingClientRect();
    if (bb.height > 300 && bb.width > 800) { const cs = getComputedStyle(e); hero = { bg: cs.backgroundColor, h: Math.round(bb.height), txt: (e.innerText||'').slice(0,40) }; break; }
  }
  return { hits, hero, canvasBg: getComputedStyle(r).backgroundColor };
});
console.log(JSON.stringify(res, null, 1));
await b.close();
