import {launch,sleep,clickText,boot2} from './lib2.mjs';
for(const [n,w,h] of [['d',1440,900],['m',390,844]]){
const {b,p}=await launch(w,h);
p.on('pageerror',e=>console.log('ERR',e.message));
await boot2(p);await sleep(800);
await p.screenshot({path:`/downloads/v-${n}-editor.png`});
const btns=await p.$$eval('button',bs=>bs.map(x=>(x.getAttribute('aria-label')||x.title||x.textContent||'').trim().slice(0,24)).filter(Boolean));
console.log(n,btns.filter(x=>/agent|setting|menu/i.test(x)));
for(const t of ['Agents']){
 const ok=await p.evaluate((t)=>{const e=[...document.querySelectorAll('button')].find(x=>((x.getAttribute('aria-label')||x.title||x.textContent||'')).includes(t));if(e){e.click();return true}return false},t);
 await sleep(900);console.log(n,t,ok);
 await p.screenshot({path:`/downloads/v-${n}-agents.png`});
 console.log(n,'copyblocks',await p.$$eval('[data-testid=copy-block]',e=>e.length));
}
await b.close();}
