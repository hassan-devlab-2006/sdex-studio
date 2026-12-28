import {launch,sleep} from './lib2.mjs';
const {b,p}=await launch(390,844);
await p.goto('http://localhost:3100/',{waitUntil:'networkidle2'});await sleep(1000);
await p.evaluate(()=>[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='Start building').click());await sleep(500);
console.log(await p.evaluate(()=>{const clip=e=>{for(let a=e.parentElement;a&&a!==document.body;a=a.parentElement){const o=getComputedStyle(a);if(o.overflowX!=='visible')return true}return false};return [...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.right>395&&r.width>0&&!clip(e)&&getComputedStyle(e).position!=='fixed'}).slice(0,10).map(e=>e.tagName+' r='+(e.getBoundingClientRect().right|0)+' '+(e.className?.toString?.().slice(0,80))+' '+(e.textContent||'').slice(0,30)).join('\n')}));
await b.close();
