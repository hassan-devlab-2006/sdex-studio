import puppeteer from 'puppeteer-core';
const jobs = [
  [/Five Guys/i, '/downloads/xg-fiveguys.png'],
  [/Hardee/i, '/downloads/xg-hardees.png'],
  [/Firehouse/i, '/downloads/xg-firehouse.png'],
  [/Wingstop/i, '/downloads/xg-wingstop.png'],
  [/Krispy/i, '/downloads/xg-krispy.png'],
];
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
for (const [re, out] of jobs) {
  const p = await b.newPage();
  await p.setViewport({ width: 1280, height: 3200 });
  await p.goto('https://sdex-studio.vercel.app', { waitUntil: 'domcontentloaded', timeout: 45000 });
  await new Promise(r=>setTimeout(r,2500));
  await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); });
  await new Promise(r=>setTimeout(r,700));
  await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); });
  await new Promise(r=>setTimeout(r,1800));
  await p.evaluate(() => { const c=[...document.querySelectorAll('button')].find(e=>/^fast food/i.test((e.textContent||'').trim().toLowerCase())); if(c) c.click(); });
  await new Promise(r=>setTimeout(r,1000));
  const found = await p.evaluate((src) => { const rx=new RegExp(src,'i'); const c=[...document.querySelectorAll('[role=button],button')].find(e=>rx.test(e.textContent||'')); if(c){c.click();return (c.textContent||'').slice(0,24);} return null; }, re.source);
  await new Promise(r=>setTimeout(r,1500));
  await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/^preview$/i.test((e.textContent||'').trim())); if(t) t.click(); });
  await new Promise(r=>setTimeout(r,1800));
  await p.screenshot({ path: out });
  console.log(out, 'clicked:', found);
  await p.close();
}
await b.close();
