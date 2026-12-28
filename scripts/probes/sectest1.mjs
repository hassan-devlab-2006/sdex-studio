import puppeteer from 'puppeteer-core';
const url = 'https://sdex-studio.vercel.app';
const args = ['--no-sandbox'];
async function session(dir){
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: [...args, '--user-data-dir=' + dir] });
  const p = (await b.pages())[0];
  await p.setViewport({ width: 1440, height: 900 });
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await new Promise(r=>setTimeout(r,6000));
  await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); });
  await new Promise(r=>setTimeout(r,800));
  return { b, p };
}
console.log('booting A');
const { b: bA, p: a } = await session('/tmp/chrome-a');
await a.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); });
await new Promise(r=>setTimeout(r,2500));
const opened = await a.evaluate(() => {
  const card=[...document.querySelectorAll('[role=button]')].find(e=>/blaze pizza/i.test(e.textContent||''));
  if(card){ card.click(); return true; } return false;
});
console.log('A opened template:', opened);
await new Promise(r=>setTimeout(r,3500));
console.log('A url:', await a.evaluate(() => location.href));
await a.screenshot({ path: '/downloads/sec-a-editor.png' });
console.log('shot A saved');
// keep A open; write marker file for next step
await a.evaluate(() => { window.__A = 1; });
console.log('A_BODY:', (await a.evaluate(() => document.body.innerText.slice(0,200))).replace(/\n/g,' | '));
await bA.close();
