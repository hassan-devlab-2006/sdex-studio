// Cart test for an unpriced order-mode brand: add item, open cart, check no empty price text, no Subtotal row, count works.
// usage: node carttest.local.mjs "<template search>" <prefix>
import puppeteer from 'puppeteer-core';
const [,, name, prefix='cart'] = process.argv;
const BASE = process.env.BASE || 'https://sdex-studio.vercel.app';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1000 });
const bad = [];
p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url().slice(0, 120)); });
await p.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 45000 }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(1000);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(1800);
const i = await p.$('input[placeholder="Search templates"]'); await i.type(name); await sl(1200);
await p.evaluate(() => { const c=[...document.querySelectorAll('[role=button]')].find(e=>/Start from this/.test(e.textContent||'')); if(c) c.click(); }); await sl(2500);
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>/^try it/i.test((e.textContent||'').trim()));t&&t.click()}); await sl(1500);
const out = { brand: name };
// font links present?
out.fonts = await p.evaluate(() => [...document.head.querySelectorAll('link[data-forge-font]')].map((l) => l.dataset.forgeFont));
// go to menu via an Order/Menu CTA
const clickText = (re) => p.evaluate((src) => { const rx = new RegExp(src, 'i'); const r = document.querySelector('.forge-canvas-root'); if (!r) return false;
  for (const e of r.querySelectorAll('[data-forge-id]')) { const t = (e.innerText || '').trim(); const bb = e.getBoundingClientRect(); if (rx.test(t) && t.length < 40 && bb.height > 8 && bb.height < 90 && e.offsetParent !== null) { e.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: bb.x + bb.width/2, clientY: bb.y + bb.height/2 })); return t; } } return false; }, re.source);
out.menuClick = await clickText(/^(order now|order here|menu|see the menu|order online)$/i); await sl(800);
// click an "Add to order"
out.addClick = await clickText(/^add to order$/i); await sl(700);
// open cart
out.cartClick = await clickText(/^review order$/i); await sl(900);
const cartText = await p.evaluate(() => { const r = document.querySelector('.forge-canvas-root'); return r ? r.innerText : ''; });
out.hasSubtotal = /subtotal/i.test(cartText);
out.hasEmptyPriceRow = /\|\s*\|/.test(cartText);
out.cartCountLine = (cartText.match(/\d+\s+items? in your order/) || [null])[0];
out.cartSnippet = cartText.slice(0, 300).replace(/\n+/g, ' | ');
// check for stray "reserve" on order-mode brand
out.reserveLeaks = (cartText.match(/reserve/gi) || []).length;
await p.screenshot({ path: `/downloads/${prefix}-cart.png` });
out.httpErrors = bad.filter((u) => !u.includes('fonts.g'));
await b.close();
console.log(JSON.stringify(out, null, 1));
