import {launch,sleep} from './lib.mjs';
const {b,p}=await launch(1440,900);
p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.goto('http://localhost:3201/');await sleep(1200);
const inp=await p.$('input');await inp.click();await p.keyboard.type('Hello there');await p.keyboard.press('Enter');await sleep(1500);
await p.screenshot({path:'/downloads/exp-chat-2.png'});
const t=await p.evaluate(()=>document.body.innerText);
console.log(t.includes('Hello there'),t.includes('Noted')||t.includes('simulated'));
await b.close();
