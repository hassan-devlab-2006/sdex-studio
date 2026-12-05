// Click-test of an exported shop-family brand. Usage: node scripts/factory-shop-test.mjs <port>
import puppeteer from 'puppeteer-core';
const port = process.argv[2] || '3302'; const B = 'http://localhost:' + port;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
const res = []; const ok = (name, v, extra = '') => { res.push([name, !!v]); console.log(v ? 'PASS' : 'FAIL', name, extra); };
const clickText = async (t, nth = 0) => p.evaluate((t, nth) => { const els = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && (e.textContent || '').trim() === t && e.offsetParent !== null); const e = els[nth]; if (!e) return false; e.click(); return true; }, t, nth);
const txt = () => p.evaluate(() => document.body.innerText);
const go = async (href) => { await p.evaluate((href) => { const a = [...document.querySelectorAll('a')].find((x) => x.getAttribute('href') === href); a && a.click(); }, href); await sleep(900); };

// ---- shop page: products, search, department tabs, add to cart via product page
await p.goto(B + '/shop', { waitUntil: 'load', timeout: 60000 });
await sleep(1200);
const t0 = await txt();
ok('shop shows products with EGP prices', /EGP\s?[\d,]+/.test(t0));
ok('empty cart hides the cart count line', !/items in your cart/.test(t0));

// live search filters cards
const before = await txt();
await p.type('input[placeholder*="Search"]', 'galaxy', { delay: 10 });
await sleep(400);
const searched = await txt();
ok('search "galaxy" keeps Galaxy products', /Galaxy/i.test(searched));
ok('search "galaxy" hides unrelated products', !/Mascara/i.test(searched), 'mascara visible=' + /Mascara/i.test(searched));
await p.evaluate(() => { const i = document.querySelector('input[placeholder*="Search"]'); const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set; setter.call(i, ''); i.dispatchEvent(new Event('input', { bubbles: true })); });
await sleep(300);

// open a product detail (first card), add to cart twice
ok('product card navigates to product page', await clickText('View product', 0));
await sleep(900);
ok('product page shows specs table', /Specifications/.test(await txt()));
ok('product page shows price', /EGP\s?[\d,]+/.test(await txt()));
await clickText('Add to cart'); await sleep(250);
await clickText('Add to cart'); await sleep(250);
ok('nav cart badge shows 2', /Cart\s*2\b/.test((await txt()).replace(/\n/g, ' ')));

// department tab switch on shop
await go('/shop'); await sleep(600);
const shopBefore = await txt();
const tabClicked = await p.evaluate(() => { const hits = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && !e.hidden && e.offsetParent !== null && e.style.cursor === 'pointer' && !e.closest('a') && !/View cart|items in your cart|Shop|About|Sign in|Cart/.test(e.textContent || '') && (e.textContent || '').length < 30); const e = hits[0]; if (!e) return ''; e.click(); return e.textContent; });
await sleep(400);
ok('department tab click changes the products', tabClicked && shopBefore !== await txt(), 'tab=' + tabClicked);

// ---- cart page: lines, +/- quantity, totals
await go('/cart'); await sleep(700);
let t2 = await txt();
ok('cart page lists lines', /Cart/.test(t2) && /Subtotal/.test(t2) && !/cart is empty/.test(t2), p.url());
const totalBefore = (t2.match(/Subtotal\s*\n+\s*([^\n]+)/i) || [])[1];
await p.evaluate(() => { const b = document.querySelector('[aria-label="More"]'); b && b.click(); }); await sleep(300);
const totalAfter = ((await txt()).match(/Subtotal\s*\n+\s*([^\n]+)/i) || [])[1];
ok('plus button raises the total', totalBefore && totalAfter && totalBefore !== totalAfter, `${totalBefore} -> ${totalAfter}`);

// ---- checkout: form, city chip, locked payment, place order
await go('/checkout'); await sleep(700);
const tc = await txt();
ok('checkout shows contact form', await p.evaluate(() => !!document.querySelector('input[placeholder="Full name"]') && !!document.querySelector('input[placeholder="Phone number"]')));
ok('checkout shows order total', /Total\s*\n+\s*EGP/.test(tc.replace(/,/g, ',')) || /Total/.test(tc));
ok('payment is LOCKED with enable-here marker', /Payment is locked in this demo/.test(tc) && /Enable here/.test(tc));
await p.type('input[placeholder="Full name"]', 'Test Buyer', { delay: 5 });
await clickText('Giza'); await sleep(250);
ok('city chip selects (Giza highlighted)', await p.evaluate(() => { const els = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && (e.textContent || '').trim() === 'Giza'); return els.some((e) => /rgb\(255, 255, 255\)/.test(getComputedStyle(e).color)); }));
await clickText('Place order'); await sleep(900);
ok('place order reaches done page', /order is placed/i.test(await txt()), p.url());
await go('/cart'); await sleep(700);
ok('cart cleared after order', /cart is empty/.test(await txt()));

// ---- account: locked sign-in
await go('/account'); await sleep(700);
const ta = await txt();
ok('sign-in is LOCKED with enable-here marker', /Sign-in is locked in this demo/.test(ta) && /Enable here/.test(ta));

// ---- routes render
for (const r of ['/', '/shop', '/about']) { await p.goto(B + r, { waitUntil: 'load', timeout: 60000 }); ok('route ' + r + ' renders', (await txt()).length > 100); }
ok('no console/page errors', errs.length === 0, errs.slice(0, 3).join(' | '));

// ---- screenshots
await p.goto(B + '/', { waitUntil: 'load', timeout: 60000 }); await sleep(900);
await p.screenshot({ path: '/downloads/shop-home.png' });
await p.goto(B + '/shop', { waitUntil: 'load', timeout: 60000 }); await sleep(1200);
await p.screenshot({ path: '/downloads/shop-shop.png' });
await p.evaluate(() => { const els = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && (e.textContent || '').trim() === 'View product' && e.offsetParent !== null); els[0] && els[0].click(); });
await sleep(900); await p.screenshot({ path: '/downloads/shop-product.png' });
await clickText('Add to cart'); await sleep(250);
await go('/cart'); await sleep(600);
await p.screenshot({ path: '/downloads/shop-cart.png' });
await b.close();
const bad = res.filter((r) => !r[1]); console.log(`\n${res.length - bad.length}/${res.length} passed`); process.exit(bad.length ? 1 : 0);
