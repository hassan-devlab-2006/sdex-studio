import {launch,sleep} from './lib2.mjs';
const out=[];const log=(...a)=>{console.log(...a)};
for(const [n,w,h,mob] of [['d',1440,900,false],['m',390,844,true]]){
 const {b,p}=await launch(w,h);
 if(mob)await p.setViewport({width:w,height:h,isMobile:true,hasTouch:true,deviceScaleFactor:1});
 const errs=new Set();
 p.on('pageerror',e=>errs.add('PAGEERR '+e.message.slice(0,120)));
 p.on('console',m=>{if(m.type()==='error')errs.add('CONSOLE '+m.text().slice(0,140))});
 p.on('requestfailed',r=>errs.add('REQFAIL '+r.url().slice(0,100)));
 p.on('response',r=>{if(r.status()>=400)errs.add('HTTP'+r.status()+' '+r.url().slice(0,100))});
 for(const path of ['/','/docs','/sign-in','/llms.txt','/nope']){
  await p.goto('http://localhost:3100'+path,{waitUntil:'networkidle2'}).catch(()=>{});await sleep(800);
  const info=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,iw:innerWidth,ar:/[\u0600-\u06FF]/.test(document.body.innerText),title:document.title,len:document.body.innerText.length}));
  log(n,path,JSON.stringify(info));
  await p.screenshot({path:`/downloads/qa-${n}-${path.replace(/\W/g,'_')}.png`});
 }
 // editor buttons sweep
 await p.goto('http://localhost:3100/',{waitUntil:'networkidle2'});await sleep(1000);
 const click=t=>p.evaluate(t=>{const e=[...document.querySelectorAll('button,a')].find(x=>(x.textContent||'').trim()===t||(x.getAttribute('aria-label')||'')===t);if(e)e.click();return !!e},t);
 for(const t of ['Start building','Got it']){await click(t);await sleep(600)}
 const labels=await p.evaluate(()=>[...new Set([...document.querySelectorAll('button')].map(x=>(x.getAttribute('aria-label')||x.textContent||'').trim()).filter(t=>t&&t.length<30))]);
 log(n,'buttons on home',labels.length,labels.slice(0,50).join(' | '));
 log(n,'ERRORS',JSON.stringify([...errs]));
 await b.close();
}
