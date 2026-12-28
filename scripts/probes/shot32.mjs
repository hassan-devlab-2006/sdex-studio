import fs from 'node:fs';
import pptr from 'puppeteer-core';
const code = fs.readFileSync('/tmp/last-code.txt','utf8').trim();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });
await p.goto('https://sdex-studio.vercel.app/', { waitUntil: 'networkidle2' });
await sleep(1300);
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>/Start building/i.test(y.textContent||'')); if(el) el.click(); });
await sleep(500);
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>/Open with a code/i.test(y.textContent||'')); if(el) el.click(); });
await sleep(400);
const i = await p.$('input[aria-label="Connection code"]'); if (i) await i.type(code);
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>/Open project/i.test(y.textContent||'')); if(el) el.click(); });
await sleep(2600);
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>/Start building/i.test(y.textContent||'')); if(el) el.click(); });
await sleep(1500);
const t = await p.evaluate(() => { const el=[...document.querySelectorAll('[data-forge-id]')].find(e=>/heading|text/i.test(e.getAttribute('data-forge-type')||'')); if(!el) return null; const r=el.getBoundingClientRect(); return {x:Math.round(r.x+60),y:Math.round(r.y+8)}; });
if (t) { await p.mouse.click(t.x, t.y); await sleep(600); }
const ed = await p.$('[data-testid="sb-edit"]'); if (ed) { await ed.click(); await sleep(700); }
const c = await p.evaluate(() => { const el=document.querySelector('[data-testid="quick-edit"]'); if(!el) return null; const r=el.getBoundingClientRect(); return {x:Math.max(0,Math.round(r.x)-6),y:Math.max(0,Math.round(r.y)-6),width:Math.round(r.width)+12,height:Math.round(r.height)+12}; });
if (c) await p.screenshot({ path: '/downloads/after-quickedit.png', clip: c });
await b.close(); console.log(c ? 'ok' : 'no popup');
