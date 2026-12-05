import puppeteer from 'puppeteer-core';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
for(const [port,tag] of [[3321,'nophoto-wendys'],[3322,'photos-steers']]){
 const p=await b.newPage();await p.setViewport({width:1280,height:900});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 for(const [r,f] of [['/','home'],['/menu','menu']]){await p.goto(`http://localhost:${port}${r}`,{waitUntil:'networkidle0',timeout:60000});await sleep(800);
  const info=await p.evaluate(()=>({broken:[...document.querySelectorAll('img')].filter(i=>!(i.complete&&i.naturalWidth>0)).length,imgs:document.querySelectorAll('img').length,seeMenu:/See menu/.test(document.body.innerText)}));
  console.log(tag,f,JSON.stringify(info));
  await p.screenshot({path:`/downloads/final-${tag}-${f}.png`});}
 console.log(tag,'errs',errs.length);
}
await b.close();
