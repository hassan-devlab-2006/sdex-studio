import {launch,sleep,boot2} from './lib2.mjs';
const {b,p}=await launch(1280,800);
const errs=new Set();p.on('pageerror',e=>errs.add(e.message.slice(0,120)));p.on('console',m=>{if(m.type()==='error')errs.add(m.text().slice(0,120))});
await boot2(p);await sleep(500);
await p.evaluate(()=>[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Got it')?.click());
const rail=['Projects','Library','Characters','Agents','Plans','Settings','Help'];
for(const t of rail){
 const ok=await p.evaluate(t=>{const e=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()===t);if(e){e.click();return true}return false},t);
 await sleep(900);
 await p.screenshot({path:`/downloads/qa4-${t}.png`});
 console.log(t,ok,await p.evaluate(()=>({sw:document.documentElement.scrollWidth,txt:document.body.innerText.length})));
 await p.keyboard.press('Escape');await sleep(300);
}
console.log('ERRS',JSON.stringify([...errs]));
await b.close();
