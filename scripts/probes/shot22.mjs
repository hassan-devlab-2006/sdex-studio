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
await p.evaluate(() => { const x = document.querySelector('button[aria-label="Show components panel"]'); x && x.click(); });
await new Promise(r => setTimeout(r, 500));
// drag the build panel to its maximum
const h = await p.$('aside[aria-label="Project controls"] [role="separator"]');
const box = await h.boundingBox();
await p.mouse.move(box.x + 2, box.y + 300); await p.mouse.down();
await p.mouse.move(box.x + 400, box.y + 300, { steps: 12 }); await p.mouse.up();
await new Promise(r => setTimeout(r, 900));
const info = await p.evaluate(() => {
  const left = document.querySelector('aside[aria-label="Project controls"]');
  const frame = document.querySelector('[data-preview-body]');
  const canvasRoot = frame ? frame.querySelector('.forge-canvas-root') : null;
  const zoomLabel = [...document.querySelectorAll('footer span')].map(s => (s.textContent||'').trim()).find(t => /%$/.test(t));
  return {
    leftW: left ? Math.round(left.getBoundingClientRect().width) : null,
    frameW: frame ? Math.round(frame.getBoundingClientRect().width) : null,
    pageWidth: canvasRoot ? Math.round(canvasRoot.getBoundingClientRect().width) : null,
    pageZoom: canvasRoot ? getComputedStyle(canvasRoot).zoom : null,
    footerZoom: zoomLabel ?? null,
  };
});
console.log('max drag', JSON.stringify(info));
await p.screenshot({ path: '/downloads/rf-max-panel.png' });
await b.close();
console.log('ok');
