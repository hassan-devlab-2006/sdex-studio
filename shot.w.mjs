// usage: node shot.local.mjs "<template search>" <prefix>
import puppeteer from 'puppeteer-core';
const [,, name, prefix='sh'] = process.argv;
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: +(process.env.W||1440), height: 900 });
await p.goto(''+(process.env.BASE||'https://sdex-studio.vercel.app')+'', { waitUntil: 'domcontentloaded', timeout: 45000 }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(1000);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(1800);
const handles = await p.$$('input'); let typed=false;
for (const h of handles) { const ph = await h.evaluate(e=>e.placeholder||''); const vis = await h.evaluate(e=>!!e.offsetParent); if (vis && ph.startsWith('Search')) { await h.type(name); typed=true; break; } }
if (!typed) { console.log(JSON.stringify({error:'no search input', name})); await b.close(); process.exit(1); }
await sl(1200);
const found = await p.evaluate(() => { const c=[...document.querySelectorAll('[role=button]')].find(e=>/Start from this/.test(e.textContent||'')); if(c){c.click();return true} return false; });
if (!found) { console.log(JSON.stringify({error:'template not found', name})); await b.close(); process.exit(1); }
await sl(2500);
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>/^try it/i.test((e.textContent||'').trim()));t&&t.click()}); await sl(1800);
const canvas = await p.$('.forge-canvas-root');
if (canvas) await canvas.screenshot({path:`/downloads/${prefix}-home.png`}); else await p.screenshot({path:`/downloads/${prefix}-home.png`});
// scroll canvas to mid-page for a second shot
await p.evaluate(()=>{const r=document.querySelector('.forge-canvas-root');const sc=r&&r.closest('[class*=scroll],div');if(sc)sc.scrollTop=1200;});
await sl(600);
if (canvas) await canvas.screenshot({path:`/downloads/${prefix}-mid.png`});
console.log(JSON.stringify({ok:true, shots:[`${prefix}-home.png`,`${prefix}-mid.png`]}));
await b.close();
