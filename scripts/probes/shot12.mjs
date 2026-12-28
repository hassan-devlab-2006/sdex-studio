import fs from 'node:fs';
import pptr from 'puppeteer-core';
const code = fs.readFileSync('/tmp/last-code.txt', 'utf8').trim();
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const w of [390, 430]) {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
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
  await p.screenshot({ path: `/downloads/m-${w}-canvas.png` });
  const overflow = await p.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth,
    bodyScroll: document.body.scrollWidth,
  }));
  console.log(w, 'canvas', JSON.stringify(overflow));
  // open the build sheet from the mobile bar
  await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /^(Build|Insert|Add)$/i.test((y.textContent || '').trim())); x && x.click(); });
  await new Promise(r => setTimeout(r, 700));
  await p.screenshot({ path: `/downloads/m-${w}-build.png` });
  const sheet = await p.evaluate(() => {
    const aside = document.querySelector('aside[aria-label="Project controls"]');
    const r = aside ? aside.getBoundingClientRect() : null;
    return { open: !!aside, w: r ? Math.round(r.width) : 0, insertBtn: !!document.querySelector('aside[aria-label="Project controls"] button[aria-pressed]') };
  });
  console.log(w, 'build', JSON.stringify(sheet));
  await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /^(Props|Properties|Edit)$/i.test((y.textContent || '').trim())); x && x.click(); });
  await new Promise(r => setTimeout(r, 700));
  await p.screenshot({ path: `/downloads/m-${w}-props.png` });
  const props = await p.evaluate(() => {
    const aside = document.querySelector('aside[aria-label="Properties"]');
    const r = aside ? aside.getBoundingClientRect() : null;
    return { open: !!aside, w: r ? Math.round(r.width) : 0, groups: [...document.querySelectorAll('aside[aria-label="Properties"] section button[aria-expanded]')].map(b => (b.textContent||'').trim().slice(0,18)) };
  });
  console.log(w, 'props', JSON.stringify(props));
  await p.close();
}
await b.close();
console.log('ok');
