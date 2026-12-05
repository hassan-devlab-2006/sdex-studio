import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 800 });
const U='http://localhost:3000/workspace';
await p.goto(U); await sl(1500);
const clickT=async(t)=>p.evaluate((t)=>{const e=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()===t);e&&e.click();return !!e},t);
// open chat
await p.evaluate(()=>{[...document.querySelectorAll('button')].find(x=>/Lisbon trip/.test(x.textContent)).click()}); await sl(600);
const inp=await p.$('input[placeholder="Write a message"]'); await inp.type('Also book a table for Friday'); await p.keyboard.press('Enter'); await sl(700);
await p.screenshot({path:'/downloads/m-chat.png'});
const s=await p.$('input[placeholder="Search chats"]'); await s.type('hotel'); await sl(800);
await p.screenshot({path:'/downloads/m-search.png'});
await s.click({clickCount:3}); await p.keyboard.press('Backspace'); await sl(500);
// delete Weekly review
await p.evaluate(()=>{const row=[...document.querySelectorAll('div')].find(d=>d.className.includes('group')&&/Weekly review/.test(d.textContent));row.querySelector('button[title="Delete chat"]').click()}); await sl(800);
await p.screenshot({path:'/downloads/m-deleted.png'});
await clickT('Usage'); await sl(800); await p.screenshot({path:'/downloads/m-usage.png'});
await clickT('Tasks'); await sl(800); await p.screenshot({path:'/downloads/m-tasks.png'});
// reload persistence
await p.goto(U); await sl(1200); const n=await p.evaluate(()=>[...document.querySelectorAll('div')].filter(d=>d.className.includes('group')).length);
console.log('chats after reload:',n);
await b.close();
