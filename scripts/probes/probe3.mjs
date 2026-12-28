import fs from 'node:fs';
import pptr from 'puppeteer-core';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const url=fs.readFileSync('/tmp/m_url.txt','utf8').trim();
const b=await pptr.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1440,height:1000});
await p.goto(url,{waitUntil:'networkidle2'}); await sleep(1200);
const r=await p.evaluate(()=>{
  const h=document.body.scrollHeight;
  const out=[];
  for (const el of document.querySelectorAll('body *')){
    const b=el.getBoundingClientRect();
    if (b.bottom>h-40 && b.height<200 && b.width>500){
      out.push({tag:el.tagName, cls:(el.className||'').toString().slice(0,30), bg:getComputedStyle(el).backgroundColor, top:Math.round(b.top), bot:Math.round(b.bottom), h:Math.round(b.height)});
    }
  }
  return {h, bodyBg:getComputedStyle(document.body).backgroundColor, htmlBg:getComputedStyle(document.documentElement).backgroundColor, out:out.slice(0,12)};
});
console.log(JSON.stringify(r,null,1));
await b.close();
