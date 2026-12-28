import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
for (const [name,out] of [['Trello','trello'],['Wealthsimple','wealthsimple'],['Sushi','yosushi'],['Criterion','criterion']]) {
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 1100 });
await p.goto('https://sdex-studio.vercel.app', { waitUntil: 'domcontentloaded', timeout: 45000 }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(1000);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(1800);
await p.evaluate(() => { const c=[...document.querySelectorAll('[role=button]')].find(e=>/Start from this/.test(e.textContent||'')); if(c) c.click(); }); await sl(2500);
console.log('lib', await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>/^library$/i.test((e.textContent||'').trim())&&e.getBoundingClientRect().left<90&&e.getBoundingClientRect().height>0);if(t){t.click();return true}return false})); await sl(1500);
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>(e.textContent||'').trim()==='Templates'&&e.getBoundingClientRect().top>45);if(t)t.click()}); await sl(1500);
const i = await p.$('input[placeholder="Search templates"]'); if(!i){console.log('no input');await p.screenshot({path:'/downloads/j-dbg.png'});continue;}
await i.click({clickCount:3}); await i.type(name); await sl(1200);
const f = await p.evaluate(() => { const c=[...document.querySelectorAll('[role=button]')].find(e=>e.className.includes('cursor-pointer')&&e.getBoundingClientRect().height>0); if(c){c.click();return c.textContent.slice(0,30);} return null; }); await sl(1500);
await p.evaluate(()=>document.querySelector('[data-testid=template-notice]')?.scrollIntoView({block:'center'})); await sl(500);
console.log(name, f, await p.evaluate(()=>document.querySelector('[data-testid=template-notice]')?.textContent.slice(0,60)));
await p.screenshot({ path: `/downloads/k-${out}.png` }); await p.close(); }
await b.close();
