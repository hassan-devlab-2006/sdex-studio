import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
for (const [fam, port, r] of [['learn', 3404, '/'], ['booking', 3401, '/']]) {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 2400 });
  await p.goto(`http://localhost:${port}${r}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await new Promise(s=>setTimeout(s,2500));
  await p.screenshot({ path: `/downloads/xp2-${fam}-home.png` });
  const t = await p.evaluate(() => document.body.innerText);
  console.log(fam, 'credit-line:', /Real names and real details/.test(t), 'rates-standin:', /Rates at the next step/.test(t));
  await p.close();
}
await b.close();
