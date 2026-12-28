/** Is the post-undo look identical to the same block merely selected? Pixel compare answers it. */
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
const clip=await p.evaluate((id)=>{const el=document.querySelector(`[data-forge-id="${id}"]`);const r=el.getBoundingClientRect();return {x:Math.round(r.x)-24,y:Math.round(r.y)-46,width:Math.round(r.width)+90,height:Math.round(r.height)+120};},big.id);
const m=(id)=>p.evaluate((nodeId)=>{const el=document.querySelector(`[data-forge-id="${nodeId}"]`);const r=el.getBoundingClientRect();const g=document.createRange();g.selectNodeContents(el);const t=g.getBoundingClientRect();return {boxY:Math.round(r.y),boxH:Math.round(r.height),textY:Math.round(t.y),textH:Math.round(t.height),tag:el.tagName,text:(el.innerText||'').trim()};},id);
// A: select only, never edit
await p.mouse.click(big.x,big.y); await sl(600);
const selOnly=await m(big.id);
await p.screenshot({path:'/downloads/undo-selonly.png',clip});
// B: session, escape, one undo
await p.keyboard.press('Enter'); await sl(700);
await p.keyboard.type(' and a whole session of writing',{delay:10}); await sl(300);
await p.keyboard.press('Escape'); await sl(700);
await p.evaluate(()=>document.activeElement instanceof HTMLElement && document.activeElement.blur());
await p.keyboard.down('Control'); await p.keyboard.press('KeyZ'); await p.keyboard.up('Control'); await sl(900);
const afterUndo=await m(big.id);
await p.screenshot({path:'/downloads/undo-after2.png',clip});
console.log(JSON.stringify({selOnly,afterUndo,clip},null,1));
await b.close();
