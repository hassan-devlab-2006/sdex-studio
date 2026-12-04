import pptr from 'puppeteer-core';
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const w of [1440, 1280]) {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: 900 });
  await p.goto('https://sdex-studio.vercel.app/', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 1200));
  await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find(x => /Start building/i.test(x.textContent || '')); b && b.click(); });
  await new Promise(r => setTimeout(r, 900));
  await p.screenshot({ path: `/downloads/rail-${w}.png` });
  await p.close();
}
await b.close();
console.log('ok');
