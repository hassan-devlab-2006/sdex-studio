import fs from 'node:fs';
import pptr from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const base=fs.readFileSync('/tmp/forge-build/project.txt','utf8').trim().split('\n')[1];
const b=await pptr.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1440,height:1000});
const out=[];
for(const s of ['workspace','run','files','preview']){
  const url=`${base}&screen=${s}`;
  await p.goto(url,{waitUntil:'networkidle2'}); await sl(500);
  const labels=await p.evaluate(()=>[...new Set([...document.querySelectorAll('a')].map(a=>(a.textContent||'').trim()).filter(Boolean))]);
  for(const t of labels){
    await p.goto(url,{waitUntil:'networkidle2'}); await sl(350);
    const ok=await p.evaluate((t)=>{const a=[...document.querySelectorAll('a')].find(x=>(x.textContent||'').trim()===t); if(!a)return false; a.click(); return true;},t);
    await sl(700);
    const land=await p.evaluate(()=>location.href.split('screen=')[1]||'base');
    out.push(`${s}: ${t} -> ${ok?land:'NOT CLICKABLE'}`);
  }
}
console.log(out.join('\n'));
await b.close();
