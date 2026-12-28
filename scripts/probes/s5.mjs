import {launch,sleep,clickText,boot2} from './lib2.mjs';
const {b,p}=await launch(1440,900);
p.on('pageerror',e=>console.log('ERR',e.message));
await boot2(p);
const names=async()=>p.evaluate(()=>[...document.querySelectorAll('[data-testid=project-picker]')].map(b=>b.previousElementSibling?.textContent));
console.log('before',await names());
await p.click('[data-testid=project-picker]');await sleep(700);
await p.screenshot({path:'/downloads/d1-plat.png'});
for(const i of [2,5,7]){
  await p.evaluate((i)=>document.querySelectorAll('[data-testid=sp-platform-item]')[i].click(),i);await sleep(1500);
  console.log('after',i,await names());
}
await p.screenshot({path:'/downloads/d2-after.png'});
await b.close();
