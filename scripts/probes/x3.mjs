import {launch,sleep,clickText,boot} from './lib.mjs';
const {b,p}=await launch(1440,900);
p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.goto('http://localhost:3100',{waitUntil:'networkidle2'});await sleep(800);await clickText(p,'Start building');await sleep(800);await clickText(p,'Got it');await clickText(p,'Browse templates');await sleep(1500);
await p.evaluate(()=>{const h=[...document.querySelectorAll('div,button')].find(e=>e.textContent&&e.textContent.startsWith('Claude (web, new chat)')&&e.children.length<8);h&&h.click()});await sleep(2500);
console.log(p.url());
await p.click('[data-testid=code-open]');await sleep(1200);
const txt=()=>p.evaluate(()=>document.querySelector('[data-testid=code-viewer] pre')?.textContent||'');
const a=await txt();console.log('len',a.length);
await p.screenshot({path:'/downloads/code-viewer-1.png'});
// add a Button by clicking component palette
const ok=await clickText(p,'Newsletter','button');await sleep(1200);
const c=await txt();console.log('changed',c!==a,c.length);
await p.screenshot({path:'/downloads/code-viewer-2.png'});
await b.close();
