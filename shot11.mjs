import fs from 'node:fs';
import pptr from 'puppeteer-core';
const code = fs.readFileSync('/tmp/last-code.txt', 'utf8').trim();
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const w of [1440, 1280]) {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: 900 });
  await p.goto('https://sdex-studio.vercel.app/', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 900));
  await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /Open with a code/i.test(y.textContent || '')); x && x.click(); });
  await new Promise(r => setTimeout(r, 300));
  const i = await p.$('input[aria-label="Connection code"]');
  if (i) await i.type(code);
  await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /Open project/i.test(y.textContent || '')); x && x.click(); });
  await new Promise(r => setTimeout(r, 2500));
  await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /Start building/i.test(y.textContent || '')); x && x.click(); });
  await new Promise(r => setTimeout(r, 900));
  await p.evaluate(() => { const x = document.querySelector('button[aria-label="Show components panel"]'); x && x.click(); });
  await p.evaluate(() => { const x = document.querySelector('button[aria-label="Expand sidebar"]'); x && x.click(); });
  await new Promise(r => setTimeout(r, 400));
  const sel = await p.evaluate(() => {
    const el = [...document.querySelectorAll('[data-forge-id]')].find(e => /TEXT|HEADING|BUTTON/i.test(e.getAttribute('data-forge-type') || ''));
    if (!el) return 'none';
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x + Math.min(r.width / 2, 40)), y: Math.round(r.y + Math.min(r.height / 2, 12)) };
  });
  if (sel && sel !== 'none') { await p.mouse.click(sel.x, sel.y); await new Promise(r => setTimeout(r, 500)); }
  await p.screenshot({ path: `/downloads/panel-insert-${w}.png` });
  const info = await p.evaluate(() => {
    const bar = document.querySelector('[data-testid="selection-bar"]');
    const canvas = document.querySelector('main');
    const br = bar ? bar.getBoundingClientRect() : null;
    const cr = canvas ? canvas.getBoundingClientRect() : null;
    const overlap = br && cr ? !(br.bottom <= cr.top + 1 || br.top >= cr.bottom - 1) && br.top < cr.top + 60 : null;
    const insBtn = [...document.querySelectorAll('button')].find(b => (b.textContent || '').trim() === 'insert');
    const pieces = document.querySelectorAll('aside[aria-label="Project controls"] button[draggable="true"]').length;
    return { barInToolbar: br ? Math.round(br.top) : null, canvasTop: cr ? Math.round(cr.top) : null, overCanvas: overlap, insertActive: insBtn ? insBtn.getAttribute('aria-pressed') : null, visiblePieces: pieces };
  });
  console.log(w, 'insert', JSON.stringify(info));
  await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => (y.textContent || '').trim() === 'layers'); x && x.click(); });
  await new Promise(r => setTimeout(r, 500));
  await p.screenshot({ path: `/downloads/panel-layers-${w}.png` });
  const lyr = await p.evaluate(() => ({ layers: document.querySelectorAll('aside[aria-label="Project controls"] [aria-label="toggle"]').length }));
  console.log(w, 'layers', JSON.stringify(lyr));
  await p.close();
}
await b.close();
console.log('ok');
