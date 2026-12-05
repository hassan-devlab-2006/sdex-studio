import fs from 'node:fs';
import pptr from 'puppeteer-core';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const url=fs.readFileSync('/tmp/m_url.txt','utf8').trim();
const b=await pptr.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1440,height:1000});
await p.goto(url,{waitUntil:'networkidle2'}); await sleep(1200);
console.log(JSON.stringify(await p.evaluate(()=>{
  const kids=[...document.body.children].filter(e=>e.tagName==='DIV').map(e=>{const s=getComputedStyle(e);const b=e.getBoundingClientRect();return {bg:s.backgroundColor,margin:s.margin,pos:s.position,h:Math.round(b.height),top:Math.round(b.top),bot:Math.round(b.bottom),html:e.outerHTML.slice(0,160)};});
  return {h:document.body.scrollHeight, bodyMargin:getComputedStyle(document.body).margin, kids};
}),null,1));
await p.screenshot({path:'/downloads/marlin-bottom-raw.png', clip:{x:0,y:1050,width:1440,height:180}});
await b.close();
