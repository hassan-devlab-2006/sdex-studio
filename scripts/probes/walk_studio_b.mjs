import fs from 'node:fs';
import pptr from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const connRaw=JSON.parse(fs.readFileSync('/home/sandbox/forge/studio.env.json','utf8')).conn;
const b=await pptr.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1440,height:900});
const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
await p.goto('https://sdex-studio.vercel.app/studio',{waitUntil:'domcontentloaded'});
await p.evaluate((c)=>localStorage.setItem('sdex.studio.env',c), connRaw);
await p.goto('https://sdex-studio.vercel.app/studio',{waitUntil:'networkidle2'}); await sl(4000);
await p.screenshot({path:'/downloads/studio-5-live.png'});
// scroll the transcript to the bottom
await p.evaluate(()=>{ const el=[...document.querySelectorAll('div')].find(d=>d.scrollHeight>d.clientHeight+200 && getComputedStyle(d).overflowY==='auto'); if(el) el.scrollTop=el.scrollHeight; });
await sl(600);
await p.screenshot({path:'/downloads/studio-6-bottom.png'});
const link=await p.evaluate(()=>{ const a=[...document.querySelectorAll('a')].find(x=>x.textContent.includes('open')||x.href.includes('vercel.run')); return a?a.href:null; });
console.log('PREVIEW', link);
if(link){ const q=await b.newPage(); await q.setViewport({width:1440,height:900}); await q.goto(link,{waitUntil:'networkidle2'}); await sl(1500); await q.screenshot({path:'/downloads/studio-7-built.png'}); }
console.log('ERRS', JSON.stringify(errs.slice(0,5)));
await b.close();
