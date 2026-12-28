import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
for (const v of ['landing','changelog','pricing']) {
  await p.goto('file:///tmp/prev-' + v + '-dark.html', { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 300));
  await p.screenshot({ path: `/downloads/p2-${v}.png`, fullPage: true });
}
await b.close(); console.log('ok');
