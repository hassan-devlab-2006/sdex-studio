// usage: node ct.mjs <port> <route,route...>  -> clicks every pointer/anchor/button element, reports no-ops
import {launch,sleep} from './lib.mjs';
const port=process.argv[2],routes=(process.argv[3]||'/').split(',');
const {b,p}=await launch(1440,900);const errs=[];p.on('pageerror',e=>errs.push(e.message));
const sig=()=>p.evaluate(()=>location.pathname+'|'+document.body.innerHTML.length+'|'+[...document.querySelectorAll('*')].filter(e=>e.hidden).length+'|'+document.body.innerHTML.replace(/\s+/g,'').slice(0,40000).split('').reduce((h,c)=>(h*31+c.charCodeAt(0))|0,7));
const cands=()=>p.evaluate(()=>{const out=[];const all=[...document.body.querySelectorAll('*')];all.forEach((e,i)=>{const cs=getComputedStyle(e);const r=e.getBoundingClientRect();if(r.width<4||r.height<4||cs.visibility==='hidden'||e.closest('[hidden]'))return;const tag=e.tagName;if(e instanceof SVGElement)return;const clk=tag==='A'||tag==='BUTTON'||(cs.cursor==='pointer');if(!clk)return;
 // deepest: skip if a child is also pointer
 if([...e.children].some(c=>getComputedStyle(c).cursor==='pointer'&&c.getBoundingClientRect().width>0))return;
 out.push({i,t:(e.innerText||e.getAttribute('aria-label')||e.tagName).trim().slice(0,28)})});return out});
let tot=0,noop=[];
for(const r of routes){
 await p.goto(`http://localhost:${port}${r}`,{waitUntil:'networkidle2'});await sleep(400);
 const cs=await cands();
 for(const c of cs.slice(0,+(process.argv[4]||999))){
  await p.goto(`http://localhost:${port}${r}`,{waitUntil:'networkidle2'});await sleep(250);
  const before=await sig();
  const ok=await p.evaluate((i)=>{const e=[...document.body.querySelectorAll('*')][i];if(!e)return false;e.scrollIntoView({block:'center'});e.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true}));return true},c.i);
  await sleep(300);const after=await sig();tot++;
  if(ok&&before===after)noop.push(r+' :: '+c.t.replace(/\n/g,' '));
 }
}
console.log('clickable tested',tot,'no-op',noop.length);noop.forEach(x=>console.log(' NOOP',x));console.log('errs',errs.slice(0,3));
await b.close();
