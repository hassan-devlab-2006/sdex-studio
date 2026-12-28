import fs from 'node:fs';
import pptr from 'puppeteer-core';
const code = fs.readFileSync('/tmp/last-code.txt', 'utf8').trim();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 2 });
await p.goto('https://sdex-studio.vercel.app/', { waitUntil: 'networkidle2' });
await sleep(1200);
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>/Start building/i.test(y.textContent||'')); if(el) el.click(); });
await sleep(500);
// open project
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>/Open with a code/i.test(y.textContent||'')); if(el) el.click(); });
await sleep(400);
const i = await p.$('input[aria-label="Connection code"]');
if (i) await i.type(code);
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>/Open project/i.test(y.textContent||'')); if(el) el.click(); });
await sleep(2600);
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>/Start building/i.test(y.textContent||'')); if(el) el.click(); });
await sleep(1500);
await p.keyboard.press('Escape'); await sleep(500);
const box = async (sel) => p.evaluate((s) => { const el = document.querySelector(s); if (!el) return null; const r = el.getBoundingClientRect(); return { x: Math.max(0, Math.round(r.x) - 4), y: Math.max(0, Math.round(r.y) - 4), width: Math.round(r.width) + 8, height: Math.round(r.height) + 8 }; }, sel);
const shot = async (sel, name) => { const c = await box(sel); if (!c) { console.log('miss', name); return; } await p.screenshot({ path: `/downloads/diag-${name}.png`, clip: c }); console.log('shot', name, JSON.stringify(c)); };
await shot('aside[aria-label="Properties"]', 'props-top');
await shot('[data-testid="right-rail"]', 'rail');
// insert grid
await shot('[data-testid="library-wrap"]', 'insert');
// theme
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>(y.textContent||'').trim()==='Theme'); if(el) el.click(); });
await sleep(600);
await shot('[data-testid="library-wrap"]', 'theme');
// quick edit
const t = await p.evaluate(() => { const el = [...document.querySelectorAll('[data-forge-id]')].find(e => /heading|text/i.test(e.getAttribute('data-forge-type')||'')); if(!el) return null; const r = el.getBoundingClientRect(); return { x: Math.round(r.x+60), y: Math.round(r.y+8) }; });
if (t) { await p.mouse.click(t.x, t.y); await sleep(600); }
const ed = await p.$('[data-testid="sb-edit"]'); if (ed) { await ed.click(); await sleep(700); }
await shot('[data-testid="quick-edit"]', 'quickedit');
await p.keyboard.press('Escape'); await sleep(300);
// export
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>(y.textContent||'').trim()==='Export'); if(el) el.click(); });
await sleep(800);
await shot('[data-testid="export-dialog"]', 'export');
await b.close(); console.log('done');
