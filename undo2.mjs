import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await pptr.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage();
await p.setViewport({width:1920,height:1080,deviceScaleFactor:1});
await openEditor(p,'http://localhost:3100');
await sl(3000);
const big=await p.evaluate(()=>{
  const el=[...document.querySelectorAll('[data-forge-id]')].find(e=>{const t=e.getAttribute('data-forge-type');const r=e.getBoundingClientRect();return (t==='Heading'||t==='Text')&&r.width>200&&r.height>24&&(e.innerText||'').trim().length>6;});
  const r=el.getBoundingClientRect(); return {id:el.getAttribute('data-forge-id'),x:r.left+r.width/2,y:r.top+r.height/2};
});
const dump=(id)=>p.evaluate((nodeId)=>{
  const el=document.querySelector(`[data-forge-id="${nodeId}"]`);
  const r=el.getBoundingClientRect();
  const range=document.createRange(); range.selectNodeContents(el);
  const tr=range.getBoundingClientRect();
  const cs=getComputedStyle(el);
  const parent=el.parentElement; const pr=parent.getBoundingClientRect(); const pcs=getComputedStyle(parent);
  return {
    html: el.outerHTML.slice(0,300),
    rect:{y:Math.round(r.y),h:Math.round(r.height)},
    textRect:{y:Math.round(tr.y),h:Math.round(tr.height)},
    css:{height:cs.height,lineHeight:cs.lineHeight,padding:cs.padding,margin:cs.margin,display:cs.display,alignSelf:cs.alignSelf,position:cs.position,transform:cs.transform,overflow:cs.overflow},
    parent:{tag:parent.tagName,display:pcs.display,align:pcs.alignItems,gap:pcs.gap,rect:{y:Math.round(pr.y),h:Math.round(pr.height)}},
  };
},id);
console.log('BEFORE', JSON.stringify(await dump(big.id),null,1));
await p.mouse.click(big.x,big.y); await sl(400);
await p.keyboard.press('Enter'); await sl(700);
await p.keyboard.type(' more',{delay:15}); await sl(300);
console.log('DURING', JSON.stringify(await dump(big.id),null,1));
await p.keyboard.press('Escape'); await sl(700);
console.log('AFTER-ESC', JSON.stringify(await dump(big.id),null,1));
await p.evaluate(()=>document.activeElement instanceof HTMLElement && document.activeElement.blur());
await p.keyboard.down('Control'); await p.keyboard.press('KeyZ'); await p.keyboard.up('Control'); await sl(800);
console.log('AFTER-UNDO', JSON.stringify(await dump(big.id),null,1));
await b.close();
