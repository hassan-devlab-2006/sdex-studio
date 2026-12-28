import {launch,sleep,clickText} from './lib.mjs';
const {b,p}=await launch(1440,900);const errs=[];p.on('pageerror',e=>errs.push(e.message));
const R=[];const ok=(n,v,x='')=>{R.push(!!v);console.log(v?'PASS':'FAIL',n,x)};
await p.goto('https://sdex-studio.vercel.app',{waitUntil:'networkidle2'});await sleep(1000);
await clickText(p,'Start building');await sleep(800);await clickText(p,'Got it');await sleep(500);
await clickText(p,'Browse templates');await sleep(1500);
const sec=await p.evaluate(()=>document.body.innerText);ok('library lists Fast food section',/Fast food/.test(sec));
// open Shake Shack card
const opened=await p.evaluate(()=>{const e=[...document.querySelectorAll('*')].filter(x=>x.children.length===0&&(x.textContent||'').trim()==='Shake Shack')[0];if(!e)return false;(e.closest('[role=button]')||e).click();return true});
await sleep(3000);await clickText(p,'Got it');await sleep(300);
ok('opened Shake Shack from library',opened&&await p.evaluate(()=>!!document.querySelector('[data-forge-id]')));
// 1 text edit
const th=await p.evaluateHandle(()=>[...document.querySelectorAll('[data-forge-id]')].find(e=>e.children.length===0&&(e.textContent||'').trim()==='Burgers, fries and shakes'));
const tb=await th.asElement().boundingBox();await p.mouse.click(tb.x+tb.width/2,tb.y+tb.height/2);await sleep(500);
await p.click('[data-testid=sb-edit]');await sleep(400);await p.click('[data-testid=qe-text]',{clickCount:3});await p.keyboard.type('Hello from my brand');await sleep(500);
ok('text edit changes canvas',await p.evaluate(()=>document.body.innerText.toLowerCase().includes('hello from my brand')));
await p.click('[data-testid=sb-edit]');await sleep(200);
// 2 image replace on logo
const ih=await p.evaluateHandle(()=>document.querySelector('img[alt="Shake Shack"]'));
const ie=ih.asElement();ok('logo is an Image node',!!ie);
const ib=await ie.boundingBox();await p.mouse.click(ib.x+ib.width/2,ib.y+ib.height/2);await sleep(500);
ok('image bar shows replace button',!!(await p.$('[data-testid=sb-image]')));
const before=await p.evaluate(()=>document.querySelector('img[alt="Shake Shack"]').src);
const fi=await p.$('[data-testid=sb-file]');await fi.uploadFile('/tmp/red.png');await sleep(3500);
const after=await p.evaluate(()=>{const i=document.querySelector('img[alt="Shake Shack"]');return i?i.src:''});
ok('replace image swaps the src to our upload',after&&after!==before&&/\/api\/img\//.test(after),after.slice(0,70));
await p.screenshot({path:'/downloads/brand-replaced.png'});
// 3 remove image then place image
const ih2=await p.evaluateHandle(()=>document.querySelector('img[alt="Shake Shack"]'));const ib2=await ih2.asElement().boundingBox();await p.mouse.click(ib2.x+ib2.width/2,ib2.y+ib2.height/2);await sleep(400);
await p.click('[data-testid=sb-remove]');await sleep(600);
const ghost=await p.evaluate(()=>document.body.innerText.includes('Place image'));ok('remove image leaves a Place image slot',ghost);
const gf=await p.$('[data-testid=ghost-file]');ok('ghost has a file input',!!gf);
if(gf){await gf.uploadFile('/tmp/red.png');await sleep(3500);}
ok('place image fills the slot',await p.evaluate(()=>[...document.querySelectorAll('img')].some(i=>/\/api\/img\//.test(i.src))&&!document.body.innerText.includes('Place image')));
await p.screenshot({path:'/downloads/brand-placed.png'});
ok('no page errors',errs.length===0,errs.slice(0,2).join('|'));
console.log(R.filter(Boolean).length+'/'+R.length);await b.close();
