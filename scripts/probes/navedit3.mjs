import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const base=process.env.BASE||'http://localhost:3100';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1440,height:1000});
const out=[];
await p.goto(base,{waitUntil:'domcontentloaded',timeout:45000}); await sl(2500);
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||''));if(t)t.click();}); await sl(1000);
await p.evaluate(()=>{const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim()));if(t)t.click();}); await sl(1800);
const i=await p.$('input[placeholder="Search templates"]'); await i.type('Eurostar'); await sl(1200);
await p.evaluate(()=>{const c=[...document.querySelectorAll('[role=button]')].find(e=>/Start from this/.test(e.textContent||''));if(c)c.click();}); await sl(2500);
const viewHead=()=>p.evaluate(()=>document.querySelector('.forge-canvas-root')?.innerText.slice(0,60));
const navPoint=()=>p.evaluate(()=>{const r=document.querySelector('.forge-canvas-root');const t=[...r.querySelectorAll('[data-forge-id]')].find(e=>(e.innerText||'').trim()==='Destinations'&&e.getBoundingClientRect().width>10);if(!t)return null;const b=t.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}});
// A) Try it ON, click nav
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>(e.textContent||'').trim()==='Try it');if(t)t.click();}); await sl(800);
let np=await navPoint(); if(np){await p.mouse.click(np.x,np.y); await sl(1000);}
out.push(['tryit-on-view',await viewHead()]);
await p.screenshot({path:'/downloads/ng-1-tryit-on.png'});
// B) Try it OFF, click nav
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>(e.textContent||'').trim()==='Try it: on');if(t)t.click();}); await sl(800);
np=await navPoint(); if(np){await p.mouse.click(np.x,np.y); await sl(900);}
out.push(['tryit-off-sel',await p.evaluate(()=>{const s=document.querySelector('[data-selected="true"]');return s?(s.innerText||'').trim().slice(0,30):null}),await viewHead()]);
await p.screenshot({path:'/downloads/ng-2-edit-select.png'});
// C) Preview overlay (Eurostar is active project now)
await p.keyboard.press('Escape'); await sl(400);
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>(e.textContent||'').trim()==='Preview');if(t)t.click();}); await sl(1500);
out.push(['preview-title',await p.evaluate(()=>document.body.innerText.match(/[^\n]*· preview/)?.[0])]);
np=await navPoint(); if(np){await p.mouse.click(np.x,np.y); await sl(1000);}
out.push(['preview-view',await viewHead()]);
await p.screenshot({path:'/downloads/ng-3-preview-nav.png'});
console.log(JSON.stringify(out,null,1));
await b.close();
