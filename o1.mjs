import {launch,sleep,clickText} from './lib.mjs';
import fs from 'fs';
const {b,p}=await launch(1440,900);
p.on('pageerror',e=>console.log('PAGEERR',e.message));
p.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,200))});
await p.goto('https://sdex-studio.vercel.app',{waitUntil:'networkidle2'});await sleep(800);
await clickText(p,'Start building');await sleep(800);await clickText(p,'Got it');await sleep(300);
await clickText(p,'Browse templates');await sleep(1500);
const cards=await p.$$('main button, section button');
for(const c of cards){const t=await c.evaluate(e=>e.textContent||'');if(/SaaS|Dashboard|Landing|Shop|Store/i.test(t)&&t.length<200){await c.click();break}}
await sleep(2500);
console.log(JSON.stringify(await p.evaluate(()=>Object.keys(localStorage))));
await b.close();
