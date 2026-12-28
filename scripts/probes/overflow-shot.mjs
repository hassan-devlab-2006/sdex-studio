/** Screenshots the worst overflow case: a nav row whose text sits outside its own box. */
import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const name=process.argv[2]||'Deezer';
const b=await pptr.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage();
await p.setViewport({width:1920,height:1080,deviceScaleFactor:1});
await openEditor(p,'http://localhost:3100');
await sl(2500);
await p.evaluate(()=>window.dispatchEvent(new CustomEvent('forge-open-picker',{detail:'plat'})));
await sl(1200);
const q=await p.$('input[placeholder="Search templates"]');
if(q){ await q.click({clickCount:3}); await q.type(name); await sl(1200); }
const clicked=await p.evaluate(()=>{const el=document.querySelector('[data-testid="asset-item"]'); if(!el) return null; const t=(el.textContent||'').trim().split('\n')[0]; el.click(); return t;});
await sl(2500);
// close the drawer so the canvas is unobstructed
await p.evaluate(()=>{const c=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')==='Close'); c?.click();});
await sl(800);
const found=await p.evaluate(()=>{
  const el=[...document.querySelectorAll('[data-forge-id]')].find(e=>(e.textContent||'').trim().toUpperCase().startsWith('YOUR LIBRARY'));
  if(!el) return null;
  const r=el.getBoundingClientRect();
  el.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  return {id:el.getAttribute('data-forge-id'),text:(el.textContent||'').trim(),rect:{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)}};
});
await sl(900);
const clip=found?{x:Math.max(0,found.rect.x-40),y:Math.max(0,found.rect.y-60),width:found.rect.w+220,height:found.rect.h+180}:undefined;
await p.screenshot({path:'/downloads/overflow-worst.png',clip});
await p.screenshot({path:'/downloads/overflow-worst-full.png',clip:{x:0,y:0,width:1920,height:1080}});
console.log(JSON.stringify({template:clicked,block:found}));
await b.close();
