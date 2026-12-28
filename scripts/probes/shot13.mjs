import fs from 'node:fs';
import pptr from 'puppeteer-core';
const code = fs.readFileSync('/tmp/last-code.txt', 'utf8').trim();
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const w of [390, 430]) {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: 900, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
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
  // full-page shot of the whole editor so the template is seen top to bottom
  await p.screenshot({ path: `/downloads/r-${w}-full.png`, fullPage: false });
  const info = await p.evaluate(() => {
    const cols = document.querySelectorAll('[data-forge-cols]').length;
    const grids = document.querySelectorAll('[data-forge-grid]').length;
    const body = document.querySelector('[data-preview-body]');
    const firstCols = document.querySelector('[data-forge-cols]');
    const dir = firstCols ? getComputedStyle(firstCols).flexDirection : null;
    return { cols, grids, container: body ? getComputedStyle(body).containerType : null, firstColsDirection: dir };
  });
  console.log(w, JSON.stringify(info));
  // scroll the canvas to the lower section and shoot again
  await p.evaluate(() => { const c = document.querySelector('[data-preview-body]'); if (c) c.scrollTop = 700; });
  await new Promise(r => setTimeout(r, 500));
  await p.screenshot({ path: `/downloads/r-${w}-lower.png` });
  await p.close();
}
await b.close();
console.log('ok');
