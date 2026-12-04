import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
const errs=[]; p.on('pageerror',e=>errs.push(String(e).slice(0,150))); p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,150))});
const clickText=(re,sel='button,[role=button]')=>p.evaluate((s,src)=>{const r=new RegExp(src,'i');const t=[...document.querySelectorAll(s)].find(e=>r.test((e.textContent||'').trim()));if(t){t.click();return true}return false},sel,re.source);
await p.goto('http://localhost:3100',{waitUntil:'domcontentloaded'}); await sl(2500);
await p.screenshot({path:'/downloads/r1-home.png'});
console.log('start',await clickText(/start building/)); await sl(1200);
console.log('templates',await clickText(/^templates/)); await sl(2000);
await p.screenshot({path:'/downloads/r2-templates.png'});
const inp=await p.$$('input'); for(const h of inp){const ph=await h.evaluate(e=>e.placeholder||'');if(ph.startsWith('Search')&&await h.evaluate(e=>!!e.offsetParent)){await h.type('Eurostar');break}}
await sl(1200);
console.log('start-from',await clickText(/Start from this/,'[role=button]')); await sl(3000);
await p.screenshot({path:'/downloads/r3-editor.png'});
console.log('export',await clickText(/^export/)); await sl(1200);
await p.screenshot({path:'/downloads/r4-export.png'});
await p.keyboard.press('Escape'); await sl(500);
// swap drag: find two previews' text elements
const pts=await p.evaluate(()=>{const f=[...document.querySelectorAll('iframe')];return f.length});
console.log('iframes',pts);
// try dragging a palette item "Hero" onto canvas
const hero=await p.evaluateHandle(()=>[...document.querySelectorAll('button,[draggable=true],[role=button]')].find(e=>/^hero$/i.test((e.textContent||'').trim())));
const hb=await hero.asElement()?.boundingBox();
console.log('hero palette',!!hb);
if(hb){await p.mouse.move(hb.x+20,hb.y+20);await p.mouse.down();await p.mouse.move(700,500,{steps:15});await p.mouse.move(720,600,{steps:10});await sl(300);await p.screenshot({path:'/downloads/r5-drag.png'});await p.mouse.up();await sl(800);await p.screenshot({path:'/downloads/r6-afterdrop.png'});}
await p.setViewport({width:390,height:844}); await sl(1000); await p.screenshot({path:'/downloads/r7-mobile.png'});
console.log('errors',errs.length,errs.slice(0,5));
await b.close();
