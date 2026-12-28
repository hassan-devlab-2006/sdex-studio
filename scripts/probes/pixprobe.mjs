import puppeteer from 'puppeteer-core';
const name = process.argv[2] || 'Chick-fil-A';
const label = process.argv[3] || 'Order now';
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
const info = await p.evaluate((label) => {
  const r = document.querySelector('.forge-canvas-root'); if (!r) return null;
  for (const e of r.querySelectorAll('[data-forge-id]')) {
    const t = (e.innerText || '').trim();
    const bb = e.getBoundingClientRect();
    if (t === label && bb.height > 20 && bb.height < 90) {
      e.scrollIntoView({ block: 'center' });
      return true;
    }
  }
  return false;
}, label);
await sl(600);
const pt = await p.evaluate((label) => {
  const r = document.querySelector('.forge-canvas-root');
  for (const e of r.querySelectorAll('[data-forge-id]')) {
    const t = (e.innerText || '').trim();
    const bb = e.getBoundingClientRect();
    if (t === label && bb.height > 20 && bb.height < 90) {
      // walk the elements at the button centre, topmost first
      const els = document.elementsFromPoint(bb.x + bb.width / 2, bb.y + bb.height / 2);
      return { x: bb.x + bb.width / 2, y: bb.y + bb.height / 2, top: els.slice(0, 6).map((el) => { const cs = getComputedStyle(el); return { tag: el.tagName, cls: (el.className || '').toString().slice(0, 70), bg: cs.backgroundColor, opacity: cs.opacity, blend: cs.mixBlendMode }; }) };
    }
  }
  return null;
}, label);
console.log(JSON.stringify({ found: info, pt }, null, 1));
await p.screenshot({ path: '/tmp/live-pix.png' });
await b.close();
