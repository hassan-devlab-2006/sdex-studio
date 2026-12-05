import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
for (const v of ['landing','pricing','docs','changelog','login','signup','notfound']) {
  await p.goto('file:///tmp/prev-' + v + '-dark.html', { waitUntil: 'load' });
  await new Promise(r => setTimeout(r, 400));
  await p.screenshot({ path: `/downloads/t-${v}-dark.png`, fullPage: true });
}
await b.close();
console.log('done');
