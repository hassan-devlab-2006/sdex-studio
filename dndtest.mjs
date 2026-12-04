import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1000 });
const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,150)));
await p.goto('http://localhost:3100',{waitUntil:'domcontentloaded'}); await sl(2500);
const click=(re,sel='button,[role=button]')=>p.evaluate((s,src)=>{const r=new RegExp(src,'i');const t=[...document.querySelectorAll(s)].find(e=>r.test((e.textContent||'').trim()));if(t){t.click();return true}return false},sel,re.source);
await click(/start building/); await sl(1000); await click(/^templates/); await sl(1800);
for(const h of await p.$$('input')){const ph=await h.evaluate(e=>e.placeholder||'');if(ph.startsWith('Search')&&await h.evaluate(e=>!!e.offsetParent)){await h.type('Swiss Chalet');break}}
await sl(1200); await click(/Start from this/,'[role=button]'); await sl(3000);
// pick two sibling cards (same parent) with different text
const info=await p.evaluate(()=>{
  const els=[...document.querySelectorAll('[data-forge-id]')];
  const byParent=new Map();
  for(const e of els){const par=e.parentElement?.closest('[data-forge-id]');if(!par)continue;const k=par.getAttribute('data-forge-id');(byParent.get(k)||byParent.set(k,[]).get(k)).push(e)}
  for(const [k,arr] of byParent){const v=arr.filter(e=>e.getBoundingClientRect().width>60&&e.getBoundingClientRect().height>40&&(e.textContent||'').trim().length>5);if(v.length>=3&&new Set(v.map(e=>e.textContent)).size>=3){return {parent:k,ids:v.slice(0,3).map(e=>e.getAttribute('data-forge-id')),texts:v.slice(0,3).map(e=>(e.textContent||'').trim().slice(0,25))}}}
  return null});
console.log('pair',JSON.stringify(info));
const order=()=>p.evaluate((par)=>[...document.querySelector(`[data-forge-id="${par}"]`).children].map(e=>(e.textContent||'').trim().slice(0,25)),info.parent);
console.log('before',JSON.stringify(await order()));
const [A,B2]=info.ids;
await p.evaluate((a)=>document.querySelector(`[data-forge-id="${a}"]`).click(),A); await sl(500);
await p.screenshot({path:'/downloads/dnd-1-selected.png'});
const res=await p.evaluate(async (a,c)=>{
  const w=(ms)=>new Promise(r=>setTimeout(r,ms));
  const src=document.querySelector(`[data-forge-id="${a}"]`),dst=document.querySelector(`[data-forge-id="${c}"]`);
  const dt=new DataTransfer(); const r=dst.getBoundingClientRect();
  const ev=(t,el,x,y)=>el.dispatchEvent(new DragEvent(t,{bubbles:true,cancelable:true,dataTransfer:dt,clientX:x,clientY:y}));
  ev('dragstart',src,0,0); await w(150); ev('dragover',dst,r.x+r.width/2,r.y+r.height/2); await w(150); ev('drop',dst,r.x+r.width/2,r.y+r.height/2); await w(150); ev('dragend',src,0,0);
  return {draggable:src.getAttribute('draggable')};
},A,B2);
console.log(JSON.stringify(res)); await sl(800);
console.log('after ',JSON.stringify(await order()));
await p.screenshot({path:'/downloads/dnd-2-after.png'});
// undo

console.log('errors',errs.length,errs);
await b.close();
