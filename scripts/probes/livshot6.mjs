import puppeteer from 'puppeteer-core';
const jobs = [
  ['fast food', /Hwy 55/i, '/downloads/sv4-hwy55.png'],
  ['fast food', /Blaze Pizza/i, '/downloads/sv4-blaze.png'],
];
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
for (const [tab, re, out] of jobs) {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 3200 });
  await p.goto('https://sdex-studio.vercel.app', { waitUntil: 'domcontentloaded', timeout: 45000 });
  await new Promise(r=>setTimeout(r,2500));
  await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); });
  await new Promise(r=>setTimeout(r,700));
  await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); });
  await new Promise(r=>setTimeout(r,1800));
  await p.evaluate((tab) => { const c=[...document.querySelectorAll('button')].find(e=>e.textContent.trim().toLowerCase().startsWith(tab)); if(c) c.click(); }, tab);
  await new Promise(r=>setTimeout(r,1000));
  const found = await p.evaluate((src) => { const rx=new RegExp(src,'i'); const c=[...document.querySelectorAll('[role=button],button')].find(e=>rx.test(e.textContent||'')); if(c){c.click();return (c.textContent||'').slice(0,30);} return null; }, re.source);
  await new Promise(r=>setTimeout(r,1500));
  await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/^preview$/i.test((e.textContent||'').trim())); if(t) t.click(); });
  await new Promise(r=>setTimeout(r,1800));
  await p.screenshot({ path: out });
  console.log(out, 'clicked:', found);
  await p.close();
}
await b.close();
