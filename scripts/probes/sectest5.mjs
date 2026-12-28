import puppeteer from 'puppeteer-core';
const url = 'https://sdex-studio.vercel.app';
async function boot(dir){
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--user-data-dir=' + dir] });
  const p = (await b.pages())[0];
  await p.setViewport({ width: 1440, height: 900 });
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await new Promise(r=>setTimeout(r,6000));
  await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); });
  await new Promise(r=>setTimeout(r,700));
  return { b, p };
}
// SESSION A: open template, EDIT the hero text, SAVE
const { b: bA, p: a } = await boot('/tmp/chrome-a');
await a.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); });
await new Promise(r=>setTimeout(r,2500));
await a.evaluate(() => { const card=[...document.querySelectorAll('[role=button]')].find(e=>/blaze pizza/i.test(e.textContent||'')); if(card) card.click(); });
await new Promise(r=>setTimeout(r,3500));
// click hero text, edit via content popup
const edited = await a.evaluate(() => {
  const el=[...document.querySelectorAll('*')].filter(e=>e.children.length===0 && /START SPREADING/i.test(e.textContent||''))[0];
  if(!el) return 'no-el';
  el.click(); return 'clicked';
});
console.log('edit click:', edited);
await new Promise(r=>setTimeout(r,1200));
await a.screenshot({ path: '/downloads/sec-a-click.png' });
const ui = await a.evaluate(() => {
  const dlg=[...document.querySelectorAll('input,textarea')].map(e=>({ph:e.placeholder||'',val:(e.value||'').slice(0,40)})).filter(x=>x.val||x.ph);
  return JSON.stringify(dlg.slice(0,10));
});
console.log('fields:', ui);
await bA.close();
