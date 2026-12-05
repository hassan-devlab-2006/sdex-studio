import puppeteer from 'puppeteer-core';
const [,, name] = process.argv;
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1000 });
await p.goto(''+(process.env.BASE||'https://sdex-studio.vercel.app')+'', { waitUntil: 'domcontentloaded', timeout: 45000 }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(1000);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(1800);
const i = await p.$('input[placeholder="Search templates"]'); await i.type(name); await sl(1200);
await p.evaluate(() => { const c=[...document.querySelectorAll('[role=button]')].find(e=>/Start from this/.test(e.textContent||'')); if(c) c.click(); }); await sl(2500);
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>/^try it/i.test((e.textContent||'').trim()));t&&t.click()}); await sl(1500);
const snap=()=>p.evaluate(()=>{const r=document.querySelector('.forge-canvas-root');return r?r.innerText.slice(0,400):''});
const res={};
for (const label of ['Get started','Get Started','See deployment options','Try','Sign up','Download']) {
  const before=await snap();
  const found=await p.evaluate((label)=>{const r=document.querySelector('.forge-canvas-root');if(!r)return false;
    const els=[...r.querySelectorAll('[data-forge-id]')].filter(e=>{const t=(e.innerText||'').trim();return t.toLowerCase().startsWith(label.toLowerCase())&&t.length<label.length+12&&e.offsetParent!==null});
    if(!els.length)return false;const e=els[els.length-1];const b=e.getBoundingClientRect();e.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:b.x+b.width/2,clientY:b.y+b.height/2}));return true},label);
  if(!found)continue;
  await sl(500); const after=await snap();
  res[label]=before===after?'DEAD':'routed';
  // go back to home via wordmark/nav first item
  await p.evaluate(()=>{const r=document.querySelector('.forge-canvas-root');const rb=r.getBoundingClientRect();const lim=rb.top+100;for(const e of r.querySelectorAll('[data-forge-id]')){const b=e.getBoundingClientRect();const t=(e.innerText||'').trim();if(b.top<lim&&t&&t.length<26){e.dispatchEvent(new MouseEvent('click',{bubbles:true}));break}}}); await sl(400);
}
console.log(name, JSON.stringify(res));
await b.close();
