/** Full-size before / during / after-one-undo shots of a text session on the hero heading. */
import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await pptr.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage();
await p.setViewport({width:1920,height:1080,deviceScaleFactor:1});
await openEditor(p,'http://localhost:3100');
await sl(3000);
const shot=(n)=>p.screenshot({path:`/downloads/${n}.png`,clip:{x:0,y:0,width:1920,height:1080}});
const big=await p.evaluate(()=>{
  const el=[...document.querySelectorAll('[data-forge-id]')].find(e=>{const t=e.getAttribute('data-forge-type');const r=e.getBoundingClientRect();return (t==='Heading'||t==='Text')&&r.width>200&&r.height>24&&(e.innerText||'').trim().length>6;});
  const r=el.getBoundingClientRect(); return {id:el.getAttribute('data-forge-id'),text:(el.innerText||'').trim(),x:r.left+r.width/2,y:r.top+r.height/2};
});
await p.mouse.click(big.x,big.y); await sl(600);
await shot('tsx-before');
await p.keyboard.press('Enter'); await sl(800);
await p.keyboard.type(' and a whole session of writing',{delay:14}); await sl(400);
await shot('tsx-during');
await p.keyboard.press('Escape'); await sl(700);
await shot('tsx-after');
await p.evaluate(()=>document.activeElement instanceof HTMLElement && document.activeElement.blur());
await p.keyboard.down('Control'); await p.keyboard.press('KeyZ'); await p.keyboard.up('Control'); await sl(800);
await shot('tsx-undo');
console.log(JSON.stringify({block:big, after:await p.evaluate(()=>document.querySelector('[data-selected="true"]')?.innerText.trim()), editors:await p.evaluate(()=>document.querySelectorAll('.ProseMirror').length)}));
await b.close();
