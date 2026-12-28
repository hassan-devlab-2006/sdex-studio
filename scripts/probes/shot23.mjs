import fs from 'node:fs';
import pptr from 'puppeteer-core';
const code = fs.readFileSync('/tmp/last-code.txt', 'utf8').trim();
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
await p.goto('https://sdex-studio.vercel.app/', { waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 900));
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /Open with a code/i.test(y.textContent || '')); x && x.click(); });
await new Promise(r => setTimeout(r, 400));
const i = await p.$('input[aria-label="Connection code"]');
if (i) await i.type(code);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /Open project/i.test(y.textContent || '')); x && x.click(); });
await new Promise(r => setTimeout(r, 2600));
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /Start building/i.test(y.textContent || '')); x && x.click(); });
await new Promise(r => setTimeout(r, 1200));
// select an element, then open quick edit from the selection toolbar
const sel = await p.evaluate(() => {
  const el = [...document.querySelectorAll('[data-forge-id]')].find(e => /HEADING/i.test(e.getAttribute('data-forge-type') || ''));
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: Math.round(r.x + Math.min(r.width / 2, 60)), y: Math.round(r.y + Math.min(r.height / 2, 10)) };
});
if (sel) { await p.mouse.click(sel.x, sel.y); await new Promise(r => setTimeout(r, 600)); }
await p.click('[data-testid="sb-edit"]');
await new Promise(r => setTimeout(r, 700));
const state = await p.evaluate(() => {
  const qe = document.querySelector('[data-testid="quick-edit"]');
  const r = qe ? qe.getBoundingClientRect() : null;
  return { open: !!qe, role: qe ? qe.getAttribute('role') : null, labelled: qe ? qe.getAttribute('aria-labelledby') !== null : null,
    box: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null,
    text: qe ? (qe.textContent || "").slice(0, 40) : null };
});
console.log('quick edit', JSON.stringify(state));
await p.screenshot({ path: '/downloads/rq-quick-edit.png' });
// escape closes it and the canvas stays usable
await p.keyboard.press('Escape');
await new Promise(r => setTimeout(r, 500));
const after = await p.evaluate(() => ({ closed: !document.querySelector('[data-testid="quick-edit"]'), propsPanel: !!document.querySelector('aside[aria-label="Properties"]') }));
console.log('after escape', JSON.stringify(after));
await b.close();
console.log('ok');
