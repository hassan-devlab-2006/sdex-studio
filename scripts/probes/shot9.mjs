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
  // make sure the build panel is open
  await p.evaluate(() => { const x = document.querySelector('button[aria-label="Show components panel"]'); x && x.click(); });
  await new Promise(r => setTimeout(r, 500));
  await p.screenshot({ path: `/downloads/shell2-${w}.png` });
  const openState = await p.evaluate(() => {
    const aside = document.querySelector('aside[aria-label="Project controls"]');
    return { build: !!aside, props: !!document.querySelector('aside[aria-label="Properties"]'), rail: getComputedStyle(document.querySelector('nav[aria-label="Workspace"]')).width };
  });
  console.log(w, JSON.stringify(openState));
  await p.evaluate(() => { const x = document.querySelector('button[aria-label="Collapse sidebar"]'); x && x.click(); });
  await new Promise(r => setTimeout(r, 600));
  await p.screenshot({ path: `/downloads/shell2-collapsed-${w}.png` });
  const colState = await p.evaluate(() => ({ rail: getComputedStyle(document.querySelector('nav[aria-label="Workspace"]')).width }));
  console.log(w, 'collapsed', JSON.stringify(colState));
  await p.close();
}
await b.close();
console.log('ok');
