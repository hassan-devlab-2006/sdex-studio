import pptr from 'puppeteer-core';
const url = `https://sdex-studio.vercel.app/s/p_jwSZyciSNnxa?t=${process.env.SDEX_SHARE_TOKEN || 'YOUR_SHARE_TOKEN'}`;
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const w of [390, 430]) {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: 780, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.goto(url, { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 900));
  for (const [i, y] of [[1, 0], [2, 1700], [3, 3400]].entries ? [[1,0],[2,1700],[3,3400]] : []) {
    await p.evaluate((yy) => window.scrollTo(0, yy), y);
    await new Promise(r => setTimeout(r, 400));
    await p.screenshot({ path: `/downloads/share-${w}-${i}.png` });
  }
  await p.close();
}
await b.close();
console.log('ok');
