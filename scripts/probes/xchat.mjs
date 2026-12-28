import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
for (const [r, name] of [['/', 'home'], ['/download', 'download']]) {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 2400 });
  await p.goto('http://localhost:3402' + r, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await new Promise(s=>setTimeout(s,2500));
  await p.screenshot({ path: `/downloads/xp2-chat-${name}.png` });
  console.log(name, 'captured');
  await p.close();
}
await b.close();
