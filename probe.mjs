import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
await p.goto(process.env.BASE||'http://localhost:3100',{waitUntil:'domcontentloaded'}); await sl(2500);
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||''));t&&t.click()}); await sl(1500);
console.log(await p.evaluate(()=>[...document.querySelectorAll('button,[role=button]')].filter(e=>e.offsetParent).map(e=>(e.textContent||'').trim().slice(0,30)).filter(Boolean).slice(0,40).join(' | ')));
await p.screenshot({path:'/downloads/probe1.png'});
await b.close();
