import {launch,sleep,clickText} from './lib.mjs';
const url=process.argv[2]||'https://sdex-studio.vercel.app';
const {b,p}=await launch(1440,900);
await p.goto(url,{waitUntil:'networkidle2'});await sleep(1000);
await clickText(p,'Start building');await sleep(800);await clickText(p,'Got it');await sleep(500);
await clickText(p,'Browse templates');await sleep(1500);
let c=await p.$$('div[role=button]');await c[0].click();await sleep(2500);await clickText(p,'Got it');
const info=()=>p.evaluate(()=>({sel:[...document.querySelectorAll('[data-selected]')].length,none:document.body.innerText.includes('Nothing selected')}));
await p.evaluate(()=>{window.__f=[];window.__i=setInterval(()=>{const n=document.body.innerText.includes('Nothing selected');window.__f.push(n?'N':'S')},30)});
const pts=[[560,250],[700,240],[560,300],[800,400],[600,600],[900,560]];
for(const [x,y] of pts){await p.mouse.click(x,y);await sleep(700);console.log(x,y,JSON.stringify(await info()))}
const f=await p.evaluate(()=>{clearInterval(window.__i);return window.__f.join('')});
console.log('timeline',f.replace(/(.)\1+/g,(m,c)=>c+m.length+' '));
await b.close();
