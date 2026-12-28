import puppeteer from 'puppeteer-core';
const url = 'https://sdex-studio.vercel.app';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--user-data-dir=/tmp/chrome-a'] });
const p = (await b.pages())[0];
await p.setViewport({ width: 1440, height: 900 });
await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
await new Promise(r=>setTimeout(r,6000));
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); });
await new Promise(r=>setTimeout(r,700));
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); });
await new Promise(r=>setTimeout(r,2500));
await p.evaluate(() => { const card=[...document.querySelectorAll('[role=button]')].find(e=>/blaze pizza/i.test(e.textContent||'')); if(card) card.click(); });
await new Promise(r=>setTimeout(r,3500));
await p.evaluate(() => { const el=[...document.querySelectorAll('*')].filter(e=>e.children.length===0 && /START SPREADING/i.test(e.textContent||''))[0]; if(el) el.click(); });
await new Promise(r=>setTimeout(r,1000));
// open Content tab
const tab = await p.evaluate(() => {
  const t=[...document.querySelectorAll('button,[role=tab]')].find(e=>/^content$/i.test((e.textContent||'').trim()));
  if(t){ t.click(); return true; } return false;
});
console.log('content tab:', tab);
await new Promise(r=>setTimeout(r,900));
const fields = await p.evaluate(() => [...document.querySelectorAll('input,textarea')].map((e,i)=>({i,ph:e.placeholder||'',val:(e.value||'').slice(0,50)})).filter(x=>/spreading|text|content/i.test(x.val+x.ph)));
console.log('text fields:', JSON.stringify(fields));
// set the first matching field to the marker
const set = await p.evaluate(() => {
  const f=[...document.querySelectorAll('input,textarea')].find(e=>/START SPREADING/i.test(e.value||''));
  if(!f) return false;
  const proto = f instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto,'value').set;
  setter.call(f, 'ZZALPHA MARKER');
  f.dispatchEvent(new Event('input',{bubbles:true}));
  f.dispatchEvent(new Event('change',{bubbles:true}));
  return true;
});
console.log('set text:', set);
await new Promise(r=>setTimeout(r,800));
const shown = await p.evaluate(() => document.body.innerText.includes('ZZALPHA MARKER'));
console.log('marker visible in app:', shown);
// save
await p.evaluate(() => { const s=[...document.querySelectorAll('button')].find(e=>/save changes/i.test(e.textContent||'')); if(s) s.click(); });
await new Promise(r=>setTimeout(r,1500));
console.log('ls after save:', await p.evaluate(() => Object.keys(localStorage).join(', ')));
const saved = await p.evaluate(() => { const k=Object.keys(localStorage).find(k=>k.includes('projects.v1')); return k ? localStorage.getItem(k).slice(0,200) : 'NONE'; });
console.log('saved blob head:', saved);
console.log('marker in saved blob:', await p.evaluate(() => { const k=Object.keys(localStorage).find(k=>k.includes('projects.v1')); return k ? localStorage.getItem(k).includes('ZZALPHA MARKER') : false; }));
await b.close();
