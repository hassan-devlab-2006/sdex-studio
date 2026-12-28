import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const pre=process.argv[2]||'bl'; const names=(process.argv[3]||'Hero,Features,Pricing').split(',');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
await p.goto(process.env.BASE||'http://localhost:3100',{waitUntil:'domcontentloaded'}); await sl(2500);
const click=(re,maxX=99999)=>p.evaluate((src,mx)=>{const r=new RegExp(src,'i');const t=[...document.querySelectorAll('button,[role=button]')].find(e=>e.offsetParent&&e.getBoundingClientRect().x<mx&&r.test((e.textContent||'').trim()));if(t){t.click();return true}return false},re,maxX);
await click('^start building'); await sl(1200); await click('^templates'); await sl(1800);
const inp=await p.$$('input'); for(const h of inp){const ph=await h.evaluate(e=>e.placeholder||'');if(ph.startsWith('Search')&&await h.evaluate(e=>!!e.offsetParent)){await h.type('Claude (web, new chat)');break}}
await sl(1200); await click('Start from this'); await sl(3000);
for(const n of names){ console.log(n, await click('^'+n+'$',330)); await sl(900); }
await click('^preview$'); await sl(2500);
const H=await p.evaluate(()=>{const els=[...document.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+200&&getComputedStyle(e).overflowY!=='visible');return els.map(e=>e.className.toString().slice(0,30)+':'+e.scrollHeight)});
console.log(H.join(' | '));
await p.screenshot({path:`/downloads/${pre}-0.png`});
for(let i=1;i<=3;i++){ await p.evaluate((i)=>{const els=[...document.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+200&&getComputedStyle(e).overflowY!=='visible');els.forEach(e=>e.scrollTop=i*800)},i); await sl(500); await p.screenshot({path:`/downloads/${pre}-${i}.png`}); }
await b.close();
