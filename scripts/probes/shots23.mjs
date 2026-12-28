import puppeteer from 'puppeteer-core';
import fs from 'fs';
const brands = JSON.parse(fs.readFileSync('/tmp/sites/list.json','utf8'));
const limit = process.argv.slice(2);
const list = limit.length ? brands.filter(b => limit.includes(b.id)) : brands;
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g,'');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
let p;
const res = [];
async function openTemplates() {
  if (p) { try { await p.close(); } catch {} }
  p = await b.newPage();
  await p.setViewport({ width: 1280, height: 950 });
  await p.goto('http://localhost:3100', { waitUntil: 'domcontentloaded', timeout: 30000 });
  await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); });
  await new Promise(r=>setTimeout(r,600));
  await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); });
  await new Promise(r=>setTimeout(r,1600));
  await p.evaluate(() => { const c=[...document.querySelectorAll('button')].find(e=>/^fast food/i.test((e.textContent||'').trim())); if(c) c.click(); });
  await new Promise(r=>setTimeout(r,900));
}
for (const [bi, br] of list.entries()) {
  const nm = norm(br.name).slice(0, 9);
  await openTemplates();
  const clicked = await p.evaluate((nm, idx) => {
    const els = [...document.querySelectorAll('[role=button],button')];
    let e = els.find(x => (x.textContent||'').toLowerCase().replace(/[^a-z0-9]/g,'').includes(nm));
    if (!e) { const cards = [...document.querySelectorAll('.grid [role=button], .grid button, [data-testid=tpl-card]')]; e = cards[idx]; }
    if (e) { e.click(); return (e.textContent||'').slice(0,24); } return null;
  }, nm, bi);
  if (!clicked) { console.log('NOCARD', br.id); res.push({id:br.id, error:'no card'}); continue; }
  await new Promise(r=>setTimeout(r,1800));
  const opened = await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/^preview$/i.test((e.textContent||'').trim())); if(t){t.click(); return true;} return false; });
  await new Promise(r=>setTimeout(r,1600));
  const info = await p.evaluate(() => {
    const sc = [...document.querySelectorAll('div')].filter(d => d.scrollHeight > d.clientHeight + 200 && d.clientHeight > 300).sort((a,b)=>b.scrollHeight-a.scrollHeight)[0];
    const imgs = [...document.querySelectorAll('img')];
    const h = [...document.querySelectorAll('h1,h2')].map(e=>(e.textContent||'').trim()).filter(Boolean).slice(0,16);
    const preview = !!document.querySelector('button') && document.body.innerText.includes('Close pre');
    return { sh: sc ? sc.scrollHeight : 0, broken: imgs.filter(i=>i.naturalWidth===0 && !/emoji/.test(i.getAttribute('src')||'')).length, imgs: imgs.length, heads: h, preview };
  });
  const file = `/downloads/s21-${br.id}.png`;
  await p.setViewport({ width: 1280, height: 3200 });
  await new Promise(r=>setTimeout(r,500));
  await p.screenshot({ path: file });
  res.push({ id: br.id, name: br.name, opened, ...info, file });
  console.log(br.id, 'prev', info.preview, 'h', info.sh, 'broken', info.broken, '|', info.heads.slice(0,4).join(' / ').slice(0,90));
}
fs.writeFileSync('/tmp/shots23.json', JSON.stringify(res,null,1));
await b.close(); console.log('done', res.length);
