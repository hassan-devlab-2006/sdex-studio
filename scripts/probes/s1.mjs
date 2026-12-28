import {launch,sleep,clickText} from './lib.mjs';
const {b,p}=await launch();
p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://localhost:3100',{waitUntil:'networkidle2'});await sleep(800);
console.log(await clickText(p,'Start building'));await sleep(1500);
await p.screenshot({path:'/downloads/a1.png'});
console.log((await p.$$eval('button',bs=>bs.map(b=>(b.textContent||'').trim().slice(0,24)).filter(Boolean))).join(' | '));
await b.close();
