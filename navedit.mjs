// Test: navigate vs edit in the editor canvas. BASE env, default local.
import puppeteer from 'puppeteer-core';
const sl = (ms) => new Promise(r => setTimeout(r, ms));
const base = process.env.BASE || 'http://localhost:3100';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1000 });
const out = [];
const snap = (f) => p.screenshot({ path: `/downloads/ne-${f}.png` });

await p.goto(base, { waitUntil: 'domcontentloaded', timeout: 45000 }); await sl(2500);
await p.evaluate(() => { const t = [...document.querySelectorAll('button')].find(e => /start building/i.test(e.textContent || '')); if (t) t.click(); }); await sl(1000);
await p.evaluate(() => { const t = [...document.querySelectorAll('button,[role=button]')].find(e => /^templates/i.test((e.textContent || '').trim())); if (t) t.click(); }); await sl(1800);
const i = await p.$('input[placeholder="Search templates"]'); await i.type('Eurostar'); await sl(1200);
await p.evaluate(() => { const c = [...document.querySelectorAll('[role=button]')].find(e => /Start from this/.test(e.textContent || '')); if (c) c.click(); }); await sl(2500);
await p.evaluate(() => { const t = [...document.querySelectorAll('button')].find(e => /^try it/i.test((e.textContent || '').trim())); t && t.click(); }); await sl(2000);

const viewState = () => p.evaluate(() => {
  const r = document.querySelector('.forge-canvas-root');
  const sel = document.querySelector('[data-selected="true"]');
  const sb = document.querySelector('[data-testid="selection-bar"]');
  return { text: r ? r.innerText.slice(0, 220) : '', selected: sel ? (sel.getAttribute('data-forge-type') + ':' + (sel.innerText || '').slice(0, 40)) : null, selbar: !!sb };
});

// find the "Destinations" nav link inside the canvas
const navPoint = await p.evaluate(() => {
  const r = document.querySelector('.forge-canvas-root');
  const els = [...r.querySelectorAll('[data-forge-id]')];
  const t = els.find(e => (e.innerText || '').trim() === 'Destinations' && e.getBoundingClientRect().width > 10);
  if (!t) return null;
  const b = t.getBoundingClientRect();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
});
out.push(['navPoint', navPoint]);

await snap('1-canvas-before');
out.push(['before', await viewState()]);
if (navPoint) { await p.mouse.click(navPoint.x, navPoint.y); await sl(900); }
await snap('2-canvas-after-nav-click');
out.push(['afterNavClick', await viewState()]);

// delete the selected element with the keyboard
await p.keyboard.press('Delete'); await sl(900);
await snap('3-canvas-after-delete');
out.push(['afterDelete', await viewState()]);
await p.keyboard.press('Escape');

// undo to restore, then open Preview and click the same nav item
await p.keyboard.down('Control'); await p.keyboard.press('z'); await p.keyboard.up('Control'); await sl(900);
await p.evaluate(() => { const t = [...document.querySelectorAll('button')].find(e => /preview/i.test(e.textContent || '')); if (t) t.click(); }); await sl(1500);
await snap('4-preview-before');
const prevState = await p.evaluate(() => { const o = [...document.querySelectorAll('div')].find(d => /preview/.test(d.className) && d.textContent.includes('Close preview')); return document.body.innerText.includes('Close preview'); });
out.push(['previewOpen', prevState]);
const navPoint2 = await p.evaluate(() => {
  const els = [...document.querySelectorAll('[data-forge-id]')];
  const t = els.find(e => (e.innerText || '').trim() === 'Destinations' && e.getBoundingClientRect().width > 10);
  if (!t) return null;
  const b = t.getBoundingClientRect();
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
});
if (navPoint2) { await p.mouse.click(navPoint2.x, navPoint2.y); await sl(1200); }
await snap('5-preview-after-nav-click');
out.push(['previewAfterClick', await p.evaluate(() => document.querySelector('.forge-canvas-root')?.innerText.slice(0, 220))]);
await p.evaluate(() => { const t = [...document.querySelectorAll('button')].find(e => /close preview/i.test(e.textContent || '')); if (t) t.click(); }); await sl(800);

// toolbar: drag mode switch visible?
await snap('6-toolbar');
out.push(['dragModeBar', await p.evaluate(() => document.body.innerText.includes('Drag mode'))]);
console.log(JSON.stringify(out, null, 1));
await b.close();
