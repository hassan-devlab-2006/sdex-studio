import puppeteer from 'puppeteer-core';
import fs from 'fs';
const only = process.argv[2] ? process.argv[2].split(',') : null;
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 900 });
await p.goto('http://localhost:3100', { waitUntil: 'networkidle2', timeout: 60000 });
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); });
await new Promise(r=>setTimeout(r,800));
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); });
await new Promise(r=>setTimeout(r,2000));
await p.evaluate(() => { const c=[...document.querySelectorAll('button')].find(e=>/^fast food/i.test((e.textContent||'').trim())); if(c) c.click(); });
await new Promise(r=>setTimeout(r,1200));
const names = await p.evaluate(() => [...document.querySelectorAll('.grid [role=button], .grid button, [data-testid=tpl-card]')].map((e,i)=>({i, t:(e.textContent||'').trim().slice(0,28)})).filter(x=>x.t));
fs.writeFileSync('/tmp/cardnames.json', JSON.stringify(names));
console.log('cards', names.length);
const results = [];
for (const c of names) {
  if (only && !only.some(o => c.t.toUpperCase().includes(o.toUpperCase()))) continue;
  try {
    await p.evaluate((i) => { const els=[...document.querySelectorAll('.grid [role=button], .grid button, [data-testid=tpl-card]')]; if(els[i]) els[i].click(); }, c.i);
    await new Promise(r=>setTimeout(r,1600));
    await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/^preview$/i.test((e.textContent||'').trim())); if(t) t.click(); });
    await new Promise(r=>setTimeout(r,1500));
    const info = await p.evaluate(() => {
      const root = document.querySelector('[class*=fixed]') || document.body;
      const imgs = [...document.querySelectorAll('img')].map(i => ({ src: i.getAttribute('src') || '', w: i.naturalWidth }));
      const heads = [...document.querySelectorAll('h1,h2,h3,[class*=text-]')].map(e=>(e.textContent||'').trim()).filter(t=>t && t.length<70);
      return { broken: imgs.filter(i => i.w === 0 && !/emoji/.test(i.src)).map(i=>i.src).slice(0,5), imgCount: imgs.length, h: document.body.scrollHeight, text: document.body.innerText.slice(0, 400) };
    });
    const shot = `/downloads/s21-${c.t.replace(/[^a-z0-9]+/gi,'-').toLowerCase().slice(0,18)}.png`;
    await p.setViewport({ width: 1280, height: 3400 });
    await new Promise(r=>setTimeout(r,600));
    await p.screenshot({ path: shot });
    await p.setViewport({ width: 1280, height: 900 });
    results.push({ card: c.t, shot, broken: info.broken, imgs: info.imgCount, h: info.h, head: info.text.split('\n').slice(0,6) });
    console.log('OK', c.t, 'broken', info.broken.length, 'imgs', info.imgCount, 'h', info.h);
    await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/close pre/i.test((e.textContent||'').trim())); if(t) t.click(); });
    await new Promise(r=>setTimeout(r,700));
    await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); });
    await new Promise(r=>setTimeout(r,900));
    await p.evaluate(() => { const c=[...document.querySelectorAll('button')].find(e=>/^fast food/i.test((e.textContent||'').trim())); if(c) c.click(); });
    await new Promise(r=>setTimeout(r,700));
  } catch (e) { console.log('ERR', c.t, String(e).slice(0,80)); }
}
fs.writeFileSync('/tmp/shots21.json', JSON.stringify(results, null, 1));
await b.close();
console.log('done', results.length);
