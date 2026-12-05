// Repro: edit text on canvas, Save, reload, check the edit survived.
import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1000 });
const BASE = process.env.BASE || 'http://localhost:3100';
await p.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 45000 }); await sl(2500);
// start building -> templates -> search stripe -> start from this
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(1000);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(1800);
const handles = await p.$$('input'); let typed=false;
for (const h of handles) { const ph = await h.evaluate(e=>e.placeholder||''); const vis = await h.evaluate(e=>!!e.offsetParent); if (vis && ph.startsWith('Search')) { await h.type('stripe'); typed=true; break; } }
await sl(1200);
await p.evaluate(() => { const c=[...document.querySelectorAll('[role=button]')].find(e=>/Start from this/.test(e.textContent||'')); if(c) c.click(); }); await sl(2500);

// find a text node on canvas, click it, change its text via the props panel
const before = await p.evaluate(() => { const r=document.querySelector('.forge-canvas-root'); return r ? r.textContent.slice(0,200) : 'NO CANVAS'; });
const MARK = 'ZZMARKER' + Date.now().toString(36);
// click first heading-ish element in canvas
const clicked = await p.evaluate(() => {
  const root = document.querySelector('.forge-canvas-root'); if (!root) return false;
  const els = root.querySelectorAll('h1,h2,h3,p,span,div');
  for (const el of els) { const t=(el.textContent||'').trim(); if (t.length>10 && t.length<80 && el.children.length===0) { el.click(); return t.slice(0,60); } }
  return false;
});
await sl(900);
// find the text prop field in the right rail and overwrite
let edited=false;
const sb = await p.$('[data-testid="sb-edit"]');
if (sb) { await sb.click(); await sl(600); }
const qe = await p.$('[data-testid="qe-text"]');
if (qe) { await qe.click({clickCount:3}); await qe.type(MARK); edited='qe-text'; }
await sl(800);
// click Save (top bar)
await p.evaluate(() => { const t=document.querySelector('[data-testid="save-btn"]'); if(t) t.click(); }); await sl(1200);
const stored = await p.evaluate(() => { for (let i=0;i<localStorage.length;i++){const k=localStorage.key(i); if(k&&k.endsWith('projects.v1')) return localStorage.getItem(k).length;} return 0; });
const markerInStore = await p.evaluate((m) => { for (let i=0;i<localStorage.length;i++){const k=localStorage.key(i); if(k&&k.endsWith('projects.v1')) return localStorage.getItem(k).includes(m);} return 'no-key'; }, MARK);
// reload and check canvas
await p.reload({ waitUntil: 'domcontentloaded' }); await sl(3000);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(2000);
const homeCards = await p.evaluate(() => [...document.querySelectorAll('[role=button]')].map(e=>(e.textContent||'').trim().slice(0,40)).filter(t=>t.length>3).slice(0,12));
const cardClicked = await p.evaluate(() => { const els=[...document.querySelectorAll('[role=button]')]; for (const el of els) { const t=(el.textContent||'').trim(); if (/financial infrastructure|paymentsissuing/i.test(t.replace(/\s/g,'')) && el.offsetParent) { el.click(); return t.slice(0,40); } } return false; });
await sl(2500);
const after = await p.evaluate((m) => { const r=document.querySelector('.forge-canvas-root'); return r ? (r.textContent.includes(m) ? 'MARKER VISIBLE' : r.textContent.slice(0,200)) : 'NO CANVAS'; }, MARK);
console.log(JSON.stringify({clicked, edited, stored, markerInStore, homeCards, cardClicked, before: before.slice(0,80), after: after.slice(0,120)}, null, 1));
await b.close();
