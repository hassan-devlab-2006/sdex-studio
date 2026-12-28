import fs from 'node:fs';
import pptr from 'puppeteer-core';
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const url=fs.readFileSync('/tmp/m_url.txt','utf8').trim();
const b=await pptr.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
// desktop
let p=await b.newPage(); await p.setViewport({width:1440,height:1000});
await p.goto(url,{waitUntil:'networkidle2'}); await sleep(1200);
console.log('BODYBG', await p.evaluate(()=>getComputedStyle(document.body).backgroundColor));
await p.addStyleTag({content:'[style*="position:fixed"],[style*="position: fixed"]{display:none!important}'});
await p.screenshot({path:'/downloads/marlin-home-final.png',fullPage:true});
await p.goto(url+'&screen=pricing',{waitUntil:'networkidle2'}); await sleep(1000);
await p.addStyleTag({content:'[style*="position:fixed"],[style*="position: fixed"]{display:none!important}'});
await p.screenshot({path:'/downloads/marlin-pricing-final.png',fullPage:true});
await p.close();
// mobile
p=await b.newPage(); await p.setViewport({width:390,height:844,isMobile:true,deviceScaleFactor:2});
await p.goto(url,{waitUntil:'networkidle2'}); await sleep(1200);
console.log('MOBILE', JSON.stringify(await p.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,h:document.body.scrollHeight}))));
await p.addStyleTag({content:'[style*="position:fixed"],[style*="position: fixed"]{display:none!important}'});
await p.screenshot({path:'/downloads/marlin-mobile-final.png',fullPage:true});
await b.close();
