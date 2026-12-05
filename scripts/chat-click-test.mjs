// Generic click test for an exported chat brand. Usage: node scripts/chat-click-test.mjs <port> <brand.json> [shotPrefix]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
const [,, port, brandPath, shot] = process.argv;
const brand = JSON.parse(fs.readFileSync(brandPath, 'utf8')); const B = 'http://localhost:' + port;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
p.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });
const res = []; const ok = (n, v, x) => { res.push(!!v); console.log(v ? 'PASS' : 'FAIL', n, x || ''); };
const txt = () => p.evaluate(() => document.body.innerText);
const clickText = (t) => p.evaluate((t) => { const e = [...document.querySelectorAll('body *')].find((e) => e.children.length === 0 && (e.textContent || '').trim() === t && e.offsetParent !== null); if (!e) return false; e.click(); return true; }, t);
const chans = brand.app.groups.flatMap((g) => g.channels);
await p.goto(B + '/app', { waitUntil: 'load', timeout: 60000 }); await sleep(1000);
let t = await txt();
ok('app lists every channel', chans.every((c) => t.includes(c.name)), chans.map((c) => c.name).join(','));
const first = chans[0].messages?.[0]?.text; if (first) ok('first channel shows its first message', t.includes(first.slice(0, 30)));
if (chans.length > 1) { await clickText(chans[1].name); await sleep(300); t = await txt(); const m2 = chans[1].messages?.[0]?.text; if (m2) ok('switching channel shows its message', t.includes(m2.slice(0, 30))); await clickText(chans[0].name); await sleep(300); }
const ph = brand.app.composer;
const sel = await p.evaluate((ph) => { const i = [...document.querySelectorAll('input,textarea')].find((i) => (i.placeholder || '').includes(ph) || (i.getAttribute('aria-label') || '').includes(ph)); if (!i) return null; i.setAttribute('data-ct', '1'); return '[data-ct="1"]'; }, ph);
ok('composer input found by brand placeholder "' + ph + '"', sel);
if (sel) { await p.click(sel); await p.type(sel, 'click test message'); await p.keyboard.press('Enter'); await sleep(400); t = await txt(); ok('sent message appears', /click test message/.test(t)); ok('composer clears', (await p.evaluate((s) => document.querySelector(s).value, sel)) === ''); }
const letters = await p.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && /^[A-Z]{1,2}$/.test((e.textContent || '').trim()) && e.offsetParent !== null).map((e) => e.textContent.trim()));
ok('no letter tiles', letters.length === 0, JSON.stringify(letters));
if (shot) await p.screenshot({ path: `/downloads/${shot}-app.png` });
for (const path of ['/', ...(brand.download ? ['/download'] : []), '/login']) {
  const r = await p.goto(B + path, { waitUntil: 'load', timeout: 60000 }); await sleep(500);
  const broken = await p.evaluate(() => [...document.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth === 0).length);
  ok(`${path} loads (${r.status()}) with no broken images`, r.status() === 200 && broken === 0, 'broken=' + broken);
  if (path === '/' && shot) await p.screenshot({ path: `/downloads/${shot}-home.png` });
}
ok('no console or page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
console.log('RESULT ' + res.filter(Boolean).length + '/' + res.length);
await b.close();
