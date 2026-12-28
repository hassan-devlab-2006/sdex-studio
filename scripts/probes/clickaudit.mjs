import puppeteer from 'puppeteer-core';
const BASE='https://tessera-sample.vercel.app';
const pages=[['landing','/'],['pricing','/pricing'],['docs','/docs'],['changelog','/changelog'],['login','/login'],['signup','/signup']];
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1440,height:900});
const out=[];
for (const [name,path] of pages){
  await p.goto(BASE+path,{waitUntil:'networkidle2'});
  const d=await p.evaluate(()=>{
    const as=[...document.querySelectorAll('a[href]')].map(a=>{const kid=a.firstElementChild||a;const r=kid.getBoundingClientRect();
      const hit=document.elementFromPoint(Math.min(Math.max(r.left+r.width/2,1),1439),Math.min(Math.max(r.top+r.height/2,1),899));
      return {t:(a.textContent||'').trim().slice(0,24),h:a.getAttribute('href'),w:Math.round(r.width),ht:Math.round(r.height),ok:!!(hit&&hit.closest('a'))};});
    const btns=[...document.querySelectorAll('button')].map(b=>({t:(b.textContent||'').trim().slice(0,20),al:b.getAttribute('aria-label')||''}));
    return {as,btns};
  });
  const seen=new Set(); const links=[];
  for(const a of d.as){const k=a.t+a.h; if(seen.has(k))continue; seen.add(k); links.push(a);}
  out.push({name, links, btns:d.btns, dead:d.as.filter(a=>!a.ok).map(a=>a.t+'|'+a.h)});
}
await b.close();
console.log(JSON.stringify(out));
