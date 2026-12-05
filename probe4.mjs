import fs from 'node:fs';
import pptr from 'puppeteer-core';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const url=fs.readFileSync('/tmp/m_url.txt','utf8').trim();
const b=await pptr.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1440,height:1000});
await p.goto(url,{waitUntil:'networkidle2'}); await sleep(1200);
console.log(JSON.stringify(await p.evaluate(()=>{
  const h=document.body.scrollHeight;
  const kids=[...document.body.children].map(e=>({tag:e.tagName,id:e.id,cls:(e.className||'').toString().slice(0,40),bg:getComputedStyle(e).backgroundColor,h:Math.round(e.getBoundingClientRect().height)}));
  const all=[...document.querySelectorAll('div')].map(e=>({e, b:e.getBoundingClientRect()})).filter(x=>x.b.height>300);
  const maxB=Math.max(...all.map(x=>x.b.bottom));
  const last=all.filter(x=>x.b.bottom>maxB-3).slice(0,4).map(x=>({cls:(x.e.className||'').toString().slice(0,40), bg:getComputedStyle(x.e).backgroundColor, bot:Math.round(x.b.bottom), h:Math.round(x.b.height)}));
  return {h, kids, maxB:Math.round(maxB), last};
}),null,1));
await b.close();
