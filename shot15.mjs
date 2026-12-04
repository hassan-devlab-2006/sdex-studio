import pptr from 'puppeteer-core';
const url = `https://sdex-studio.vercel.app/s/p_jwSZyciSNnxa?t=${process.env.SDEX_SHARE_TOKEN || 'YOUR_SHARE_TOKEN'}`;
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 390, height: 900, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
await p.goto(url, { waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 1000));
const info = await p.evaluate(() => {
  const all = [...document.querySelectorAll('[data-forge-cols]')];
  const body = all.filter(e => !e.hasAttribute('data-forge-nav'));
  const dirs = body.slice(0, 6).map(e => getComputedStyle(e).flexDirection);
  const grid = document.querySelector('[data-forge-grid]');
  return { total: all.length, nonNav: body.length, dirs, gridCols: grid ? getComputedStyle(grid).gridTemplateColumns : null };
});
console.log(JSON.stringify(info));
await b.close();
