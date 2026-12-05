// Precise round-trip probe: reload, accept consent if shown, open the stripe project card, read its canvas.
import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1000 });
const BASE = process.env.BASE || 'http://localhost:3100';
const MARK = process.env.MARK || '';
await p.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 45000 }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(2000);
// what projects do the cards show?
const cards = await p.evaluate(() => [...document.querySelectorAll('[role=button],button')].map(e=>(e.textContent||'').trim().slice(0,50)).filter(t=>/stripe|dashboard|analytics/i.test(t)).slice(0,10));
// click the stripe card
const clickedCard = await p.evaluate(() => {
  const els=[...document.querySelectorAll('[role=button],button,a,div')];
  for (const el of els) { const t=(el.textContent||'').trim(); if (/stripe/i.test(t) && t.length<60 && el.offsetParent) { el.click(); return t.slice(0,50); } }
  return false;
});
await sl(2500);
const canvasText = await p.evaluate(() => { const r=document.querySelector('.forge-canvas-root'); return r ? r.textContent.slice(0,300) : 'NO CANVAS'; });
const markerVisible = MARK ? canvasText.includes(MARK) : 'no-mark';
console.log(JSON.stringify({cards, clickedCard, markerVisible, canvasText: canvasText.slice(0,150)}, null, 1));
await b.close();
