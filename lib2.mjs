import {launch,sleep,clickText} from './lib.mjs';
export {launch,sleep,clickText};
export async function boot2(p,w){
  await p.goto('http://localhost:3100',{waitUntil:'networkidle2'});await sleep(800);
  await clickText(p,'Start building');await sleep(600);await clickText(p,'Got it');await sleep(300);
  await clickText(p,'Browse templates');await sleep(1200);
  await p.evaluate(()=>{const el=[...document.querySelectorAll('*')].find(e=>e.children.length===0&&e.textContent==='Claude (web, new chat)');let n=el;for(let i=0;i<4&&n;i++){n.click();n=n.parentElement}});await sleep(2500);
}
