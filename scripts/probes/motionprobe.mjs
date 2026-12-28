import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await pptr.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage();
await p.setViewport({width:1920,height:1080,deviceScaleFactor:1});
await openEditor(p,'http://localhost:3100');
await sl(2500);
const out=await p.evaluate(()=>{
  const g=(el)=>{const s=getComputedStyle(el);return {dur:s.transitionDuration,props:s.transitionProperty,ease:s.transitionTimingFunction};};
  const tile=[...document.querySelectorAll('button')].find(b=>b.title&&b.title.startsWith('Insert '));
  const node=document.querySelector('.forge-canvas-root [data-forge-id]');
  const btn=[...document.querySelectorAll('button')].find(b=>/Save changes/.test(b.innerText||''));
  return {tile:tile?g(tile):null,node:node?g(node):null,save:btn?g(btn):null};
});
console.log(JSON.stringify(out,null,1));
await b.close();
