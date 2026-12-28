import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
p.on('console', m => { const t = m.text(); if (!/Download the React|DevTools/i.test(t)) console.log('CONSOLE:', t.slice(0, 200)); });
p.on('pageerror', e => console.log('PAGEERROR:', String(e).slice(0, 300)));
await p.goto('http://localhost:3100/', { waitUntil: 'domcontentloaded', timeout: 45000 }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(1000);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(1800);
const i = await p.$('input[placeholder="Search templates"]'); await i.type('friendlys'); await sl(1200);
await p.evaluate(() => { const c=[...document.querySelectorAll('[role=button]')].find(e=>/Start from this/.test(e.textContent||'')); if(c) c.click(); }); await sl(2500);
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>/^try it/i.test((e.textContent||'').trim()));t&&t.click()}); await sl(3000);
const out = await p.evaluate(() => ({
  styleCount: document.querySelectorAll('style').length,
  forgeEls: document.querySelectorAll('[data-forge-font]').length,
  canvasFontProps: (() => { const el = document.querySelector('.forge-canvas-root [style*="font-family"]'); return el ? el.getAttribute('style').slice(0, 120) : null; })(),
}));
console.log(JSON.stringify(out));
await b.close();
