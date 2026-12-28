import puppeteer from 'puppeteer-core';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage();const rq=[];
p.on('response',async r=>{try{if(/javascript/.test(r.headers()['content-type']||'')){const x=await r.buffer();rq.push([r.url().split('/').pop(),x.length])}}catch{}});
await p.goto('http://localhost:3100',{waitUntil:'networkidle0'});
const tot=rq.reduce((a,r)=>a+r[1],0);
console.log('home JS files',rq.length,'raw KB',Math.round(tot/1024));
console.log(rq.sort((a,b)=>b[1]-a[1]).slice(0,5).map(r=>r[0]+' '+Math.round(r[1]/1024)+'K').join('\n'));
await b.close();
