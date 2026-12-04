import pptr from 'puppeteer-core';
const url = `https://sdex-studio.vercel.app/s/p_jwSZyciSNnxa?t=${process.env.SDEX_SHARE_TOKEN || 'YOUR_SHARE_TOKEN'}`;
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const w of [390, 430]) {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: 900, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.goto(url, { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 1200));
  await p.screenshot({ path: `/downloads/share-${w}-full.png`, fullPage: true });
  const info = await p.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, h: document.documentElement.scrollHeight, cols: document.querySelectorAll('[data-forge-cols]').length, dir: (() => { const e = document.querySelector('[data-forge-cols]'); return e ? getComputedStyle(e).flexDirection : null; })(), burger: !!document.querySelector('.forge-burger'), burgerShown: (() => { const e = document.querySelector('.forge-burger'); return e ? getComputedStyle(e).display : null; })() }));
  console.log(w, JSON.stringify(info));
  await p.close();
}
await b.close();
console.log('ok');
