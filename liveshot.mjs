// usage: node liveshot.mjs <nameRegex> <chipRegex|-> <out-prefix> [navLabel[:out] ...]
import puppeteer from 'puppeteer-core';
const [,, name, chip, prefix, ...navs] = process.argv;
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: +(process.env.VH||2000) });
await p.goto('https://sdex-studio.vercel.app', { waitUntil: 'domcontentloaded', timeout: 45000 }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(700);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(1800);
await p.evaluate(()=>{const i=[...document.querySelectorAll('input')].find(x=>x.placeholder==='Search templates'); window.__si=i;});
{ const i = await p.$('input[placeholder="Search templates"]'); if (i) { await i.click({clickCount:3}); await i.type(name.replace(/Template$/,'').replace(/[^A-Za-z0-9 ]/g,'')); await sl(1200); } }
if (chip !== '-') { await p.evaluate((src) => { const rx=new RegExp(src,'i'); const c=[...document.querySelectorAll('button')].find(e=>rx.test((e.textContent||'').trim())); if(c) c.click(); }, chip); await sl(1000); }
const found = await p.evaluate((src) => { const rx=new RegExp(src,'i'); const c=[...document.querySelectorAll('[role=button],button')].filter(e=>rx.test(e.textContent||'')).sort((a,b)=>(a.textContent||'').length-(b.textContent||'').length)[0]; if(c){c.click();return (c.textContent||'').slice(0,30);} return null; }, name);
console.log('card', found); await sl(1500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/^preview$/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(1800);
await p.screenshot({ path: `/downloads/${prefix}-home.png` }); console.log(`/downloads/${prefix}-home.png`);
for (const nv of navs) {
  const [label, out] = nv.split(':');
  const ok = await p.evaluate(([l,l0]) => { const t=[...document.querySelectorAll('a,button,span,div,p')].filter(e=>(l0?(e.textContent||'').trim().includes(l)&&(e.textContent||'').trim().length<l.length+4:(e.textContent||'').trim()===l)&&e.children.length===0).find(e=>{const r=e.getBoundingClientRect();return l0?r.top>130:(r.top>25&&r.top<130);}); if(t){t.click();return true;} return false; }, [label.replace(/^~/,''), label.startsWith('~')]);
  await sl(1500); await p.screenshot({ path: `/downloads/${prefix}-${out||label.toLowerCase()}.png` }); console.log(label, ok);
}
await b.close();
