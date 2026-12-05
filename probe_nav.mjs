import fs from 'node:fs';
import pptr from 'puppeteer-core';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const url = fs.readFileSync('/tmp/m_url.txt','utf8').trim();
const b = await pptr.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p = await b.newPage();
await p.setViewport({width:1440,height:1000});
await p.goto(url,{waitUntil:'networkidle2'});
await sleep(1200);
const r = await p.evaluate(()=>{
  const els=[...document.querySelectorAll('*')].filter(e=>(e.textContent||'').trim()==='Pricing');
  return els.slice(0,6).map(e=>({tag:e.tagName, cls:(e.className||'').toString().slice(0,40), attrs:[...e.attributes].map(a=>a.name+'='+a.value.slice(0,40))}));
});
console.log(JSON.stringify(r,null,1));
const hash=await p.evaluate(()=>location.href);
console.log('URL',hash);
await b.close();
