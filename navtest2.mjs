// usage: node navtest2.mjs "<template search>" <prefix>
import puppeteer from 'puppeteer-core';
const [,, name, prefix='nv'] = process.argv;
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1000 });
await p.goto('https://sdex-studio.vercel.app', { waitUntil: 'domcontentloaded', timeout: 45000 }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(1000);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(1800);
const i = await p.$('input[placeholder="Search templates"]'); await i.type(name); await sl(1200);
await p.evaluate(() => { const c=[...document.querySelectorAll('[role=button]')].find(e=>/Start from this/.test(e.textContent||'')); if(c) c.click(); }); await sl(2500);
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>/^try it/i.test((e.textContent||'').trim()));t&&t.click()}); await sl(1500);
const snap=()=>p.evaluate(()=>{const r=document.querySelector('.forge-canvas-root');return r?r.innerText.slice(0,400):''});
// nav labels = leaf texts in the top 15% of the canvas root
const navs = await p.evaluate(()=>{const r=document.querySelector('.forge-canvas-root');if(!r)return [];
  const rb=r.getBoundingClientRect(); const lim=rb.top+Math.min(120, rb.height*0.12);
  const out=[];for(const e of r.querySelectorAll('[data-forge-id]')){const b=e.getBoundingClientRect();if(b.top<lim&&b.height>8&&b.height<80&&e.offsetParent!==null){const t=(e.innerText||'').trim();if(t&&t.length<26&&!t.includes('\n'))out.push({id:e.getAttribute('data-forge-id'),t})}}
  const seen=new Set();return out.filter(o=>!seen.has(o.t)&&seen.add(o.t))});
let tested=0, dead=[], routed=[];
for (const n of navs) {
  const cur = await p.evaluate((id)=>{const e=document.querySelector('[data-forge-id="'+id+'"]');if(!e)return null;const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}},n.id);
  if(!cur) continue;
  const before=await snap(); await p.mouse.click(cur.x,cur.y); await sl(450); const after=await snap(); tested++;
  if(before===after) dead.push(n.t); else routed.push(n.t);
}
await p.screenshot({path:`/downloads/${prefix}-nav.png`});
console.log(JSON.stringify({navs:navs.map(n=>n.t),tested,routed,dead}));
await b.close();
