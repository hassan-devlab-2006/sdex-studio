import {launch,sleep,clickText} from './lib.mjs';
const url=process.argv[2]||'https://sdex-studio.vercel.app';
const {b,p}=await launch(1440,900);const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(url,{waitUntil:'networkidle2'});await sleep(1000);
await clickText(p,'Start building');await sleep(800);await clickText(p,'Got it');await sleep(500);
await clickText(p,'Browse templates');await sleep(1500);
const c=await p.$$('div[role=button]');await c[0].click();await sleep(2500);await clickText(p,'Got it');
// install sampler
await p.evaluate(()=>{window.__s=[];const t0=performance.now();const aside=()=>{const h=[...document.querySelectorAll('*')].find(e=>/^Properties$/.test((e.textContent||'').trim())&&e.children.length===0);return h};
 const tick=()=>{const nothing=document.body.innerText.includes('Nothing selected');const tabs=document.body.innerText.includes('Advanced');window.__s.push([Math.round(performance.now()-t0),(nothing?'N':'S')+(document.body.innerText.includes('Drop on a project')||document.body.innerText.includes('Drop into')||document.body.innerText.includes('Drop above')?'D':''),document.querySelectorAll('[data-selected]').length]);};
 window.__i=setInterval(tick,40)});
// click a text element in the first preview
const target=await p.evaluateHandle(()=>{const els=[...document.querySelectorAll('h1,h2,p,span,div')].filter(e=>e.children.length===0&&(e.textContent||'').trim().length>6&&e.getBoundingClientRect().top>150&&e.getBoundingClientRect().left>360&&e.getBoundingClientRect().left<1000);return els[3]});
const bb=await target.asElement().boundingBox();
await p.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2);await sleep(200);
const cx=bb.x+bb.width/2,cy=bb.y+bb.height/2;await p.mouse.down();await p.mouse.move(cx+6,cy+3,{steps:3});await p.mouse.up();
await sleep(3000);
const s=await p.evaluate(()=>{clearInterval(window.__i);return window.__s});
let flips=0;for(let i=1;i<s.length;i++)if(s[i][1]!==s[i-1][1])flips++;
console.log('samples',s.length,'state flips',flips);console.log(s.filter((x,i)=>i===0||x[1]!==s[i-1][1]).map(x=>x.join(':')).join(' '));
await p.screenshot({path:'/downloads/flick-after.png'});console.log('errs',errs.slice(0,3));await b.close();
