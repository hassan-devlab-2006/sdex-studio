import puppeteer from 'puppeteer-core';
const [,, name] = process.argv;
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1000 });
await p.goto(''+(process.env.BASE||'https://sdex-studio.vercel.app')+'', { waitUntil: 'domcontentloaded', timeout: 45000 }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(1000);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(1800);
const i = await p.$('input[placeholder="Search templates"]'); await i.type(name); await sl(1200);
const found = await p.evaluate(() => { const c=[...document.querySelectorAll('[role=button]')].find(e=>/Start from this/.test(e.textContent||'')); if(c){c.click();return true} return false; });
if (!found) { console.log(JSON.stringify({error:'not found'})); await b.close(); process.exit(1); }
await sl(2500);
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>/^try it/i.test((e.textContent||'').trim()));t&&t.click()}); await sl(2500);
console.log('frames:', p.frames().length);
for (const f of p.frames()) {
  const out = await f.evaluate(async () => {
    await document.fonts.ready;
    return {
      url: location.href.slice(0, 60),
      styles: [...document.querySelectorAll('style[data-forge-font]')].map(s => s.dataset.forgeFont),
      links: [...document.querySelectorAll('link[data-forge-font]')].map(l => l.dataset.forgeFont),
      fonts: [...document.fonts].map(x => `${x.family}|${x.weight}|${x.status}`).slice(0, 25),
    };
  }).catch(e => ({ err: String(e).slice(0, 80) }));
  console.log(JSON.stringify(out));
}
await b.close();
