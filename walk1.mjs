import pptr from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await pptr.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1440,height:1000});
const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,160))}); p.on('pageerror',e=>errs.push('PAGEERROR '+String(e).slice(0,160)));
await p.goto('https://sdex-studio.vercel.app',{waitUntil:'networkidle2'}); await sl(2500);
const d=await p.evaluate(()=>({
  text:(document.body.innerText||'').replace(/\n+/g,' | ').slice(0,800),
  btns:[...document.querySelectorAll('button,[role=button],a')].map(e=>((e.textContent||'').trim().replace(/\s+/g,' ').slice(0,32)||e.getAttribute('aria-label')||e.tagName)).filter(Boolean).slice(0,50)
}));
console.log('LANDING', JSON.stringify(d));
await p.screenshot({path:'/downloads/w1-landing.png'});
console.log('ERRS', JSON.stringify(errs.slice(0,6)));
await b.close();
