import {launch,sleep,clickText} from './lib.mjs';
const {b,p}=await launch(1440,900);const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('https://sdex-studio.vercel.app',{waitUntil:'networkidle2'});await sleep(1000);
await clickText(p,'Start building');await sleep(800);await clickText(p,'Got it');await sleep(500);
await clickText(p,'Browse templates');await sleep(1500);
const c=await p.$$('div[role=button]');await c[0].click();await sleep(2500);await clickText(p,'Got it');await sleep(300);
const has=async(id)=>!!(await p.$(`[data-testid=${id}]`));
console.log('bar before click:',await has('selection-bar'),'panel:',await has('quick-edit'));
// pick the greeting text
const h=await p.evaluateHandle(()=>[...document.querySelectorAll('[data-forge-id]')].find(e=>(e.textContent||'').includes('Good evening')&&e.children.length===0));
const bb=await h.asElement().boundingBox();
await p.mouse.click(bb.x+bb.width/2,bb.y+bb.height/2);await sleep(600);
const bar=await (await p.$('[data-testid=selection-bar]')).boundingBox();
console.log('bar after click:',!!bar,'bar bottom',Math.round(bar.y+bar.height),'element top',Math.round(bb.y),'(attached if close)');
await p.screenshot({path:'/downloads/sel-bar.png'});
// pencil -> panel, edit text
await p.click('[data-testid=sb-edit]');await sleep(500);
await p.click('[data-testid=qe-text]',{clickCount:3});await p.keyboard.type('Hello Hassan');await sleep(500);
console.log('text edited, in canvas:',await p.evaluate(()=>document.body.innerText.includes('Hello Hassan')));
await p.click('[data-testid=sb-edit]');await sleep(300);console.log('panel closed by pencil:',!(await has('quick-edit')));
// move down/up
const idx=async()=>p.evaluate(()=>{const e=document.querySelector('[data-selected=true]');return e?[...e.parentElement.children].indexOf(e):-1});
const i0=await idx();await p.click('[data-testid=sb-down]');await sleep(400);const i1=await idx();await p.click('[data-testid=sb-up]');await sleep(400);const i2=await idx();console.log('move idx',i0,i1,i2);
// add (duplicate)
const cnt=()=>p.evaluate(()=>[...document.querySelectorAll('[data-forge-id]')].filter(e=>(e.textContent||'').trim()==='Hello Hassan'&&e.children.length===0).length);
const n0=await cnt();await p.click('[data-testid=sb-add]');await sleep(500);console.log('add: count',n0,'->',await cnt());
// remove then add back
await p.click('[data-testid=sb-remove]');await sleep(500);const n2=await cnt();console.log('after remove',n2,'add-back chip',await has('add-back'),'bar hidden',!(await has('selection-bar')));
await p.screenshot({path:'/downloads/sel-removed.png'});
await p.click('[data-testid=add-back]');await sleep(500);console.log('after add back',await cnt());
console.log('grab handle draggable',await p.$eval('[data-testid=sb-grab]',e=>e.draggable));
console.log('errs',errs.slice(0,3));await b.close();
