import puppeteer from 'puppeteer-core';
const URL=process.argv[2]||'http://localhost:3100', TPL=process.argv[3]||'Swiss Chalet', SHOT=process.argv[4];
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1440,height:1000});
await p.goto(URL,{waitUntil:'domcontentloaded'}); await sl(2500);
const click=(re,sel='button,[role=button]')=>p.evaluate((s,src)=>{const r=new RegExp(src,'i');const t=[...document.querySelectorAll(s)].find(e=>r.test((e.textContent||'').trim()));if(t){t.click();return true}return false},sel,re.source);
await click(/start building/); await sl(1000); await click(/^templates/); await sl(1800);
for(const h of await p.$$('input')){const ph=await h.evaluate(e=>e.placeholder||'');if(ph.startsWith('Search')&&await h.evaluate(e=>!!e.offsetParent)){await h.type(TPL);break}}
await sl(1200); await click(/Start from this/,'[role=button]'); await sl(3500);
const out=await p.evaluate(async()=>{
  const raf=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const els=[...document.querySelectorAll('[data-forge-id]')].filter(e=>{const r=e.getBoundingClientRect();return r.width>40&&r.height>20&&r.top>0&&r.top<900});
  const nodes=els.length;
  const dt=new DataTransfer();
  const ev=(t,el,x,y)=>el.dispatchEvent(new DragEvent(t,{bubbles:true,cancelable:true,dataTransfer:dt,clientX:x,clientY:y}));
  const src=els[Math.min(5,els.length-1)];
  src.click(); await raf();
  ev('dragstart',src,0,0); await raf();
  // dragover across 40 distinct targets: each forces a drop-target state change + re-render
  const times=[];
  for(let i=0;i<40;i++){const el=els[(i*3)%els.length];const r=el.getBoundingClientRect();const t0=performance.now();ev('dragover',el,r.x+r.width/2,r.y+r.height/2);await raf();times.push(performance.now()-t0)}
  times.sort((a,b)=>a-b);
  const avg=times.reduce((a,b)=>a+b,0)/times.length;
  const dst=els[Math.min(12,els.length-1)];const r=dst.getBoundingClientRect();
  const t1=performance.now(); ev('drop',dst,r.x+r.width/2,r.y+r.height/2); await raf(); const drop=performance.now()-t1;
  ev('dragend',src,0,0);
  return {domNodes:document.querySelectorAll('[data-forge-id]').length,dragoverAvgMs:+avg.toFixed(1),dragoverP95Ms:+times[Math.floor(times.length*0.95)].toFixed(1),dropMs:+drop.toFixed(1)};
});
console.log(JSON.stringify(out));
if(SHOT) await p.screenshot({path:SHOT});
await b.close();
