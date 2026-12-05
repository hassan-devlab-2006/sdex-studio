import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const base=process.env.BASE||'http://localhost:3100';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1440,height:1000});
const out=[]; const snap=(f)=>p.screenshot({path:`/downloads/nf-${f}.png`});
await p.goto(base,{waitUntil:'domcontentloaded',timeout:45000}); await sl(2500);
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||''));if(t)t.click();}); await sl(1000);
await p.evaluate(()=>{const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim()));if(t)t.click();}); await sl(1800);
const i=await p.$('input[placeholder="Search templates"]'); await i.type('Eurostar'); await sl(1200);
await p.evaluate(()=>{const c=[...document.querySelectorAll('[role=button]')].find(e=>/Start from this/.test(e.textContent||''));if(c)c.click();}); await sl(2500);
// ensure Try it is OFF
const tryState=()=>p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>/^try it/i.test((e.textContent||'').trim()));return t?t.textContent.trim():'missing'});
out.push(['tryit',await tryState()]);
const state=()=>p.evaluate(()=>{const r=document.querySelector('.forge-canvas-root');const sel=document.querySelector('[data-selected="true"]');const sb=document.querySelector('[data-testid="selection-bar"]');
  return {view:r?r.innerText.slice(0,80):'',selected:sel?(sel.getAttribute('data-forge-type')+':'+(sel.innerText||'').trim().slice(0,30)):null,selbar:!!sb,dragmode:document.body.innerText.includes('DRAG MODE')}});
const navPoint=()=>p.evaluate(()=>{const r=document.querySelector('.forge-canvas-root');const t=[...r.querySelectorAll('[data-forge-id]')].find(e=>(e.innerText||'').trim()==='Destinations'&&e.getBoundingClientRect().width>10);if(!t)return null;const b=t.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}});
await snap('1-edit-before');
out.push(['before',await state()]);
let np=await navPoint(); if(np){await p.mouse.click(np.x,np.y); await sl(900);}
await snap('2-edit-nav-clicked');
out.push(['afterNavClick',await state()]);
// delete via SelectionBar X button
const sbx=await p.$('[data-testid="sb-remove"]');
if(sbx){await sbx.click(); await sl(800);} else {await p.keyboard.press('Delete'); await sl(800);}
await snap('3-edit-after-delete');
out.push(['afterDelete',await state()]);
// undo
await p.keyboard.down('Control'); await p.keyboard.press('z'); await p.keyboard.up('Control'); await sl(900);
out.push(['afterUndo',await state()]);
// Try it ON, click nav again
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>/^try it$/i.test((e.textContent||'').trim()));if(t)t.click();}); await sl(800);
np=await navPoint(); if(np){await p.mouse.click(np.x,np.y); await sl(1000);}
await snap('4-tryit-nav-clicked');
out.push(['tryItNav',await state()]);
// turn Try it off, open Preview overlay (active project = Eurostar from earlier selection)
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>/^try it: on$/i.test((e.textContent||'').trim()));if(t)t.click();}); await sl(500);
await p.evaluate(()=>{const t=[...document.querySelectorAll('button')].find(e=>/^\s*preview\s*$/i.test((e.textContent||'').trim()));if(t)t.click();}); await sl(1500);
await snap('5-preview-overlay');
np=await navPoint(); if(np){await p.mouse.click(np.x,np.y); await sl(1000);}
await snap('6-preview-after-nav');
out.push(['previewNav',await p.evaluate(()=>document.querySelector('.forge-canvas-root')?.innerText.slice(0,80))]);
console.log(JSON.stringify(out,null,1));
await b.close();
