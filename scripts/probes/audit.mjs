import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const W=+(process.env.W||1440), H=+(process.env.H||900), tag=process.env.TAG||'a';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: W, height: H });
const click=(re,sel='button,[role=button]')=>p.evaluate((s,src)=>{const r=new RegExp(src,'i');const t=[...document.querySelectorAll(s)].find(e=>r.test((e.textContent||'').trim())&&e.offsetParent);if(t){t.click();return true}return false},sel,re.source);
await p.goto('http://localhost:3100',{waitUntil:'domcontentloaded'}); await sl(2500);
await p.screenshot({path:`/downloads/au-${tag}-1home.png`});
await click(/start building/); await sl(1200);
await p.screenshot({path:`/downloads/au-${tag}-2start.png`});
await click(/^templates/); await sl(2000);
await p.screenshot({path:`/downloads/au-${tag}-3library.png`});
for(const h of await p.$$('input')){const ph=await h.evaluate(e=>e.placeholder||'');if(ph.startsWith('Search')&&await h.evaluate(e=>!!e.offsetParent)){await h.type('Stripe');break}}
await sl(1200); await click(/Start from this/,'[role=button]'); await sl(3000);
await p.screenshot({path:`/downloads/au-${tag}-4editor.png`});
await click(/^export/); await sl(1200);
await p.screenshot({path:`/downloads/au-${tag}-5export.png`});
await b.close();
