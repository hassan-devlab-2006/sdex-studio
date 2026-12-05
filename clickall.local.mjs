// usage: node clickall.mjs "<template search>" <out-prefix>
import puppeteer from 'puppeteer-core';
const [,, name, prefix='ca'] = process.argv;
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1000 });
await p.goto(''+(process.env.BASE||'https://sdex-studio.vercel.app')+'', { waitUntil: 'domcontentloaded', timeout: 45000 }); await sl(2500);
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); }); await sl(1000);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); }); await sl(1800);
const i = await p.$('input[placeholder="Search templates"]'); await i.type(name); await sl(1200);
await p.evaluate(() => { const c=[...document.querySelectorAll('[role=button]')].find(e=>/Start from this/.test(e.textContent||'')); if(c) c.click(); }); await sl(2500);
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>/^try it/i.test((e.textContent||'').trim()));t&&t.click()}); await sl(1500);
const dead=[]; let tested=0, seen=new Set(); const states=new Set();
const snap=()=>p.evaluate(()=>{const r=document.querySelector('.forge-canvas-root');return r?r.innerHTML.length+':'+r.innerText.length+':'+[...r.querySelectorAll('[data-forge-id]')].filter(e=>e.offsetParent!==null).length+':'+r.innerText.slice(0,300):''});
const cands=()=>p.evaluate(()=>{const r=document.querySelector('.forge-canvas-root');if(!r)return [];
  const ok=(e)=>{const b=e.getBoundingClientRect();return b.width>8&&b.height>8&&b.height<120&&e.offsetParent!==null};
  const out=[];for(const e of r.querySelectorAll('[data-forge-id]')){const t=e.getAttribute('data-forge-type');if(!ok(e))continue;
    const txt=(e.innerText||'').trim().replace(/\s+/g,' ').slice(0,28);
    const kids=[...e.querySelectorAll('[data-forge-id]')];
    const isBtn=t==='Button';
    const isItem=(t==='Row'||t==='Stack'||t==='Box')&&kids.length>=1&&kids.length<=4&&txt.length>0&&txt.length<28&&kids.every(k=>['Text','Icon','Badge','Image'].includes(k.getAttribute('data-forge-type')));
    const isIcon=t==='Icon'&&!e.closest('[data-forge-type=Button]');
    if(isBtn||isItem){const b=e.getBoundingClientRect();out.push({id:e.getAttribute('data-forge-id'),label:txt||t,x:b.x+b.width/2,y:b.y+b.height/2,t})}}
  return out});
const home = await snap();
const list = await cands();
for (const c of list) {
  if (seen.has(c.label+c.t)) continue; seen.add(c.label+c.t);
  const cur = await p.evaluate((id)=>{const e=document.querySelector('[data-forge-id="'+id+'"]');if(!e)return null;e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}},c.id);
  if(!cur) continue;
  const before=await snap(); await p.mouse.click(cur.x,cur.y); await sl(350); const after=await snap(); tested++;
  if (before===after) dead.push(c.label); else { /* go back home state if possible */ }
}
await p.screenshot({path:`/downloads/${prefix}-end.png`});
console.log(JSON.stringify({candidates:list.length,tested,dead:dead.length,deadList:dead}));
await b.close();
