import puppeteer from 'puppeteer-core';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage','--disable-blink-features=AutomationControlled']});
const p=await b.newPage(); await p.setViewport({width:1400,height:900});
await p.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36');
for(const url of ['https://www.krispykreme.com/menu','https://www.krispykreme.com/menu/doughnuts']){
 try{
  await p.goto(url,{waitUntil:'networkidle2',timeout:40000});
  await new Promise(r=>setTimeout(r,4000));
  const d=await p.evaluate(()=>{const cl=(s)=>(s||'').replace(/\s+/g,' ').trim();
   const hs=[...document.querySelectorAll('h1,h2,h3')].map(e=>cl(e.textContent)).filter(x=>x&&x.length<90);
   return {title:document.title,hs:[...new Set(hs)].slice(0,18)};});
  console.log(url,'|',d.title.slice(0,60),'|',d.hs.join(' / ').slice(0,400));
 }catch(e){console.log(url,'ERR',String(e).slice(0,80));}
}
await b.close();
