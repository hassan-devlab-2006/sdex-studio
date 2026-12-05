// usage: node fontcheck.mjs "<template search>" — reports forge-font injection + document.fonts status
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
if (!found) { console.log(JSON.stringify({error:'template not found', name})); await b.close(); process.exit(1); }
await sl(2500);
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>/^try it/i.test((e.textContent||'').trim()));t&&t.click()}); await sl(2500);
const out = await p.evaluate(async () => {
  await document.fonts.ready;
  const styles = [...document.querySelectorAll('style[data-forge-font]')].map(s => s.dataset.forgeFont);
  const links = [...document.querySelectorAll('link[data-forge-font]')].map(l => l.dataset.forgeFont);
  const fonts = [...document.fonts].map(f => `${f.family}|${f.weight}|${f.status}`);
  const canvas = document.querySelector('.forge-canvas-root');
  let computed = null;
  if (canvas) { const el = canvas.querySelector('h1,h2,[style*=font]') || canvas.firstElementChild; if (el) computed = getComputedStyle(el).fontFamily; }
  return { styles, links, fonts: fonts.slice(0, 25), computed };
});
console.log(JSON.stringify({ brand: name, ...out }, null, 1));
await b.close();
