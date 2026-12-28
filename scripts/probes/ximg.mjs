import {launch,sleep,clickText} from './lib.mjs';
const {b,p}=await launch(1440,900);const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('https://sdex-studio.vercel.app',{waitUntil:'networkidle2'});await sleep(1000);
await clickText(p,'Start building');await sleep(800);await clickText(p,'Got it');await sleep(500);
await clickText(p,'Browse templates');await sleep(1200);
// restaurants section
await p.type('input[placeholder^="Search"]','Shake Shack');await sleep(1000);
const c=await p.$$('div[role=button]');await c[0].click();await sleep(2800);await clickText(p,'Got it');await sleep(300);
const has=async(id)=>!!(await p.$(`[data-testid=${id}]`));
await clickText(p,'Gallery');await sleep(1200);const img=await p.evaluateHandle(()=>{const e=[...document.querySelectorAll('[data-forge-type=Image]')].find(e=>e.getBoundingClientRect().width>60);if(e)e.scrollIntoView({block:'center'});return e});await sleep(600);
await p.screenshot({path:'/downloads/img-pre.png'});const el=img.asElement();console.log('image found',!!el);
const bb=await el.boundingBox();await p.mouse.click(bb.x+bb.width/2,bb.y+bb.height/2);await sleep(600);
console.log('bar',await has('selection-bar'),'replace btn',await has('sb-image'));
const id=await el.evaluate(e=>e.getAttribute('data-forge-id'));
const src0=await el.evaluate(e=>e.getAttribute('src'));console.log('src0',src0);
await (await p.$('[data-testid=sb-file]')).uploadFile('/tmp/red.png');await sleep(3500);
const src1=await p.evaluate((id)=>document.querySelector(`[data-forge-id="${id}"]`)?.getAttribute('src'),id);
console.log('src changed:',src0!==src1,String(src1).slice(0,60));
const ok=await p.evaluate(async(u)=>{const r=await fetch(u);return r.status+' '+r.headers.get('content-type')},src1);console.log('served',ok);
await p.screenshot({path:'/downloads/img-replaced.png'});
// remove -> placeholder
await p.click('[data-testid=sb-remove]');await sleep(600);
console.log('placeholder slot',await has('add-back'),'bar hidden',!(await has('selection-bar')));
await p.screenshot({path:'/downloads/img-slot.png'});
await (await p.$('[data-testid=ghost-file]')).uploadFile('/tmp/red.png');await sleep(3500);
console.log('after place: slot gone',!(await has('add-back')),'bar',await has('selection-bar'),'img src',String(await p.evaluate(()=>document.querySelector('[data-selected=true]')?.getAttribute('src'))).slice(0,50));
console.log('errs',errs.slice(0,3));await b.close();
