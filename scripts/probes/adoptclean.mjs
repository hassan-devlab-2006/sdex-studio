import puppeteer from 'puppeteer-core';
const NEW='https://sdex-studio.vercel.app';
const code = process.argv[2];
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1440,height:900});
await p.goto(NEW+'/',{waitUntil:'networkidle2'}); await new Promise(r=>setTimeout(r,800));
await p.evaluate(()=>{const btns=[...document.querySelectorAll('button')];btns.find(x=>/Open with a code/i.test(x.textContent||''))?.click();});
await new Promise(r=>setTimeout(r,250));
const i=await p.$('input[aria-label="Connection code"]'); if(i){await i.type(code);}
await p.screenshot({path:'/downloads/share-after-code.png'});
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/Open project/i.test(x.textContent||''))?.click();});
await new Promise(r=>setTimeout(r,2500));
// dismiss the welcome guide so the canvas is visible
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/Start building/i.test(x.textContent||''))?.click();});
await new Promise(r=>setTimeout(r,900));
await p.screenshot({path:'/downloads/share-after-editor.png'});
// and the Projects tab, to show it is a normal saved project now
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/My projects/i.test(x.textContent||''))?.click();});
await new Promise(r=>setTimeout(r,1200));
await p.screenshot({path:'/downloads/share-after-projects.png'});
await b.close(); console.log('ok');
