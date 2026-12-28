import fs from 'node:fs';
import pptr from 'puppeteer-core';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const url=fs.readFileSync('/tmp/m_url.txt','utf8').trim();
const b=await pptr.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1440,height:1000});
await p.goto(url,{waitUntil:'networkidle2'}); await sleep(1200);
console.log(JSON.stringify(await p.evaluate(()=>{
  const out=[];
  for (const el of document.querySelectorAll('*')){
    const b=el.getBoundingClientRect();
    if (b.bottom>1175 && getComputedStyle(el).position!=='fixed'){
      out.push({tag:el.tagName,cls:(el.className||'').toString().slice(0,24),pos:getComputedStyle(el).position,bot:Math.round(b.bottom),h:Math.round(b.height),mb:getComputedStyle(el).marginBottom,pb:getComputedStyle(el).paddingBottom,bg:getComputedStyle(el).backgroundColor});
    }
  }
  return {html:document.documentElement.scrollHeight, body:document.body.scrollHeight, htmlBg:getComputedStyle(document.documentElement).backgroundColor, items:out.slice(0,10)};
}),null,1));
await b.close();
