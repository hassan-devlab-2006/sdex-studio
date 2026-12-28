import {launch,sleep,clickText} from './lib.mjs';
const {b,p}=await launch(1440,900);
p.on('pageerror',e=>console.log('PAGEERR',e.message));
p.on('console',m=>{const t=m.text();if(/Content Security|CSP|Refused/i.test(t))console.log('CSP',t.slice(0,220))});
for(const u of ['/','/docs','/sign-in']){await p.goto('https://sdex-studio.vercel.app'+u,{waitUntil:'networkidle2'});await sleep(800)}
await p.goto('https://sdex-studio.vercel.app',{waitUntil:'networkidle2'});
await clickText(p,'Start building');await sleep(800);await clickText(p,'Got it');await clickText(p,'Browse templates');await sleep(1500);
const cards=await p.$$('main button, section button');for(const c of cards){const t=await c.evaluate(e=>e.textContent||'');if(/SaaS|Dashboard|Landing|Shop|Store/i.test(t)&&t.length<200){await c.click();break}}
await sleep(2500);
console.log('nodes',await p.evaluate(()=>document.querySelectorAll('[data-forge-type]').length));
await p.screenshot({path:'/downloads/csp-check.png'});
await b.close();
