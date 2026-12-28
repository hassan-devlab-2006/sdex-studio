import puppeteer from 'puppeteer-core';
const targets = [['Blaze Pizza','sv3-blaze'], ['Hwy 55','sv3-hwy55']];
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
for (const [name, file] of targets) {
  await p.setViewport({ width: 1280, height: 3200 });
  await p.goto('https://sdex-studio.vercel.app', { waitUntil: 'domcontentloaded', timeout: 45000 });
  await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); });
  await new Promise(r=>setTimeout(r,700));
  await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); });
  await new Promise(r=>setTimeout(r,1800));
  await p.evaluate(() => { const c=[...document.querySelectorAll('button')].find(e=>/^fast food/i.test((e.textContent||'').trim())); if(c) c.click(); });
  await new Promise(r=>setTimeout(r,1000));
  await p.evaluate((nm) => { const c=[...document.querySelectorAll('[role=button],button')].find(e=>(e.textContent||'').includes(nm)); if(c) c.click(); }, name);
  await new Promise(r=>setTimeout(r,1500));
  await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/^preview$/i.test((e.textContent||'').trim())); if(t) t.click(); });
  await new Promise(r=>setTimeout(r,1500));
  await p.screenshot({ path: `/downloads/${file}.png` });
  console.log(file, 'captured');
}
await b.close();
