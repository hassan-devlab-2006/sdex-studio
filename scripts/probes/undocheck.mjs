/** Re-runs the exact gesture and measures the block itself after the undo. */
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
  const r=el.getBoundingClientRect(); return {id:el.getAttribute('data-forge-id'),text:(el.innerText||'').trim(),x:r.left+r.width/2,y:r.top+r.height/2};
});
const measure=(id)=>p.evaluate((nodeId)=>{
  const el=document.querySelector(`[data-forge-id="${nodeId}"]`);
  if(!el) return null;
  const r=el.getBoundingClientRect();
  const cs=getComputedStyle(el);
  return {tag:el.tagName, text:(el.innerText||'').trim(), editing:el.getAttribute('data-editing'),
    rect:{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height)},
    height:cs.height, minHeight:cs.minHeight, display:cs.display, overflow:cs.overflow,
    fontSize:cs.fontSize, lineHeight:cs.lineHeight};
},id);
const clipOf=async(id)=>p.evaluate((nodeId)=>{const el=document.querySelector(`[data-forge-id="${nodeId}"]`);const r=el.getBoundingClientRect();return {x:Math.max(0,Math.round(r.x)-30),y:Math.max(0,Math.round(r.y)-40),width:Math.round(r.width)+120,height:Math.round(r.height)+110};},id);
const shot=async(n,clip)=>p.screenshot({path:`/downloads/${n}.png`,clip});

const before=await measure(big.id);
await shot('undo-before', await clipOf(big.id));
await p.mouse.click(big.x,big.y); await sl(500);
await p.keyboard.press('Enter'); await sl(800);
await p.keyboard.type(' and a whole session of writing',{delay:12}); await sl(400);
const during=await measure(big.id);
await shot('undo-during', await clipOf(big.id));
await p.keyboard.press('Escape'); await sl(700);
const afterEsc=await measure(big.id);
await p.evaluate(()=>document.activeElement instanceof HTMLElement && document.activeElement.blur());
await p.keyboard.down('Control'); await p.keyboard.press('KeyZ'); await p.keyboard.up('Control'); await sl(900);
const afterUndo=await measure(big.id);
await shot('undo-after', await clipOf(big.id));
await p.screenshot({path:'/downloads/undo-after-full.png',clip:{x:0,y:0,width:1920,height:1080}});
console.log(JSON.stringify({id:big.id,before,during,afterEsc,afterUndo},null,1));
await b.close();
