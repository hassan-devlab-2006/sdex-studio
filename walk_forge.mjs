import fs from 'node:fs';
import pptr from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const url=fs.readFileSync('/tmp/forge-build/project.txt','utf8').trim().split('\n')[1];
const b=await pptr.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1440,height:1000});
const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,120)));
async function shot(name){ await p.addStyleTag({content:'[style*="position:fixed"],[style*="position: fixed"]{display:none!important}'}); await p.screenshot({path:`/downloads/forge-${name}.png`}); }
await p.goto(url,{waitUntil:'networkidle2'}); await sl(1200);
for (const s of ['workspace','run','files','preview']){
  if(s!=='workspace'){ await p.goto(`${url}&screen=${s}`,{waitUntil:'networkidle2'}); await sl(900); }
  const info=await p.evaluate(()=>({h:document.body.scrollHeight,t:(document.body.innerText||'').replace(/\n+/g,' | ').slice(0,200)}));
  console.log('SCREEN',s,JSON.stringify(info).slice(0,240));
  await shot(s);
}
await p.goto(url,{waitUntil:'networkidle2'}); await sl(800);
const links=await p.evaluate(()=>[...document.querySelectorAll('a')].map(a=>({t:(a.textContent||'').trim().slice(0,28),h:a.getAttribute('href')})).filter(x=>x.t));
const seen=new Set(); const report=[];
for(const l of links){ const k=l.t+l.h; if(seen.has(k))continue; seen.add(k);
  await p.goto(url,{waitUntil:'networkidle2'}); await sl(450);
  const ok=await p.evaluate((t)=>{const a=[...document.querySelectorAll('a')].find(x=>(x.textContent||'').trim()===t); if(!a) return false; a.click(); return true;}, l.t);
  await sl(800);
  const after=await p.evaluate(()=>({u:location.href.split('screen=')[1]||'base'}));
  report.push({label:l.t, clicked:ok, landed:after.u});
}
console.log('LINKS', JSON.stringify(report));
console.log('ERRS', JSON.stringify(errs.slice(0,5)));
await b.close();
