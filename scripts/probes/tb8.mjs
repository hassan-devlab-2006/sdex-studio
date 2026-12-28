import puppeteer from 'puppeteer-core';
const sites=[['wingstop','https://www.wingstop.com/'],['firehouse_subs','https://www.firehousesubs.com/'],['jack_in_the_box','https://www.jackinthebox.com/']];
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--disable-dev-shm-usage']});
for(const[id,url]of sites){
 try{
  const p=await b.newPage(); await p.setViewport({width:1400,height:900});
  await p.goto(url,{waitUntil:'domcontentloaded',timeout:35000});
  await new Promise(r=>setTimeout(r,3000));
  const d=await p.evaluate(()=>{const cl=(s)=>(s||'').replace(/\s+/g,' ').trim();
   const hs=[...document.querySelectorAll('h1,h2')].map(e=>({t:cl(e.textContent),top:Math.round(e.getBoundingClientRect().top+window.scrollY)})).filter(x=>x.t&&x.t.length<80&&x.top>=0).sort((a,c)=>a.top-c.top).map(x=>x.t);
   return {title:document.title,hs:hs.slice(0,14)};});
  console.log(id,'|',d.title.slice(0,50),'|',d.hs.join(' / ').slice(0,300));
  await p.close();
 }catch(e){console.log(id,'ERR',String(e).slice(0,60));}
}
await b.close();
