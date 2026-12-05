// usage: node navtest3.mjs "<template search>" <prefix>
import puppeteer from 'puppeteer-core';
const [,, name, prefix='nv'] = process.argv;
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
const topLabels=()=>p.evaluate(()=>{const r=document.querySelector('.forge-canvas-root');if(!r)return [];
  const rb=r.getBoundingClientRect(); const lim=rb.top+Math.min(120, rb.height*0.12);
  const out=[];for(const e of r.querySelectorAll('[data-forge-id]')){const b=e.getBoundingClientRect();if(b.top<lim&&b.height>8&&b.height<80&&e.offsetParent!==null){const t=(e.innerText||'').trim();if(t&&t.length<26&&!t.includes('\n'))out.push(t)}}
  return [...new Set(out)]});
const clickLabel=(label)=>p.evaluate((label)=>{const r=document.querySelector('.forge-canvas-root');if(!r)return false;
  for(const e of r.querySelectorAll('[data-forge-id]')){const b=e.getBoundingClientRect();const t=(e.innerText||'').trim();if(t===label&&e.offsetParent!==null){const t2=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)||e;t2.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:b.x+b.width/2,clientY:b.y+b.height/2}));return true}}
  return false},label);
const labels = await topLabels();
let tested=0, dead=[], routed=[];
for (const t of labels) {
  const before=await snap();
  const found=await clickLabel(t); if(!found){dead.push(t+'(notfound)');continue}
  await sl(500); const after=await snap(); tested++;
  if(before===after) dead.push(t); else routed.push(t);
}
await p.screenshot({path:`/downloads/${prefix}-nav.png`});
console.log(JSON.stringify({navs:labels,tested,routed,dead}));
await b.close();
