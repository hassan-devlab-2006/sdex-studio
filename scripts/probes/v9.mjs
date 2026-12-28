import {launch,sleep,clickText,boot2} from './lib2.mjs';
const {b,p}=await launch(1440,900);
p.on('pageerror',e=>console.log('ERR',e.message));
await boot2(p);await sleep(500);
await clickText(p,'Got it');
await p.click('[data-testid=project-picker]');await sleep(600);
const nodes=async()=>p.evaluate(()=>document.querySelectorAll('[data-forge-id]').length);
console.log('nodes before',await nodes());
async function drag(sel,idx,target){
 await p.evaluate(({sel,idx,target})=>{
  const src=document.querySelectorAll(sel)[idx];
  const dt=new DataTransfer();
  src.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));
  const t=document.querySelector(target);const r=t.getBoundingClientRect();
  const o={bubbles:true,cancelable:true,dataTransfer:dt,clientX:r.x+r.width/2,clientY:r.y+r.height/2};
  t.dispatchEvent(new DragEvent('dragenter',o));t.dispatchEvent(new DragEvent('dragover',o));t.dispatchEvent(new DragEvent('drop',o));
  src.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:dt}));
 },{sel,idx,target});await sleep(1200);
}

await p.click('[data-testid=sp-tab-char]');await sleep(600);
const titles=await p.$$eval('[data-testid=sp-char-item]',e=>e.map(x=>x.title));
console.log(titles.length,titles.slice(0,60).join('|'));
const pi=titles.findIndex(t=>/plush|puff|mochi/i.test(t));console.log('plush idx',pi);
await drag('[data-testid=sp-char-item]',pi<0?0:pi,'[data-forge-type=Stack]');
const read=()=>p.evaluate(()=>{const c=document.querySelector('[data-forge-type=Character]');const im=c?.querySelector('img');return im?{src:im.src.split('/').pop(),anim:getComputedStyle(im).animationName}:null});
console.log('after drop',JSON.stringify(await read()));
await p.click('[data-testid=sp-tab-anim]');await sleep(400);
const al=await p.$$eval('[data-testid=sp-anim-item]',e=>e.map(x=>x.textContent.trim().slice(0,12)));
const fi=al.findIndex(t=>t.startsWith('Float'));
await drag('[data-testid=sp-anim-item]',fi,'[data-forge-type=Character]');
console.log('after Float',JSON.stringify(await read()));
const hi=al.findIndex(t=>t.startsWith('Hop'));
await drag('[data-testid=sp-anim-item]',hi,'[data-forge-type=Character]');
console.log('after Hop',JSON.stringify(await read()));
await b.close();