import puppeteer from 'puppeteer-core';
import fs from 'fs';
const brands = JSON.parse(fs.readFileSync('/tmp/sites/list.json','utf8'));
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g,'');
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1280, height: 950 });
await p.goto('http://localhost:3100', { waitUntil: 'networkidle2', timeout: 60000 });
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); });
await new Promise(r=>setTimeout(r,800));
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); });
await new Promise(r=>setTimeout(r,2000));
await p.evaluate(() => { const c=[...document.querySelectorAll('button')].find(e=>/^fast food/i.test((e.textContent||'').trim())); if(c) c.click(); });
await new Promise(r=>setTimeout(r,1200));
const res = [];
for (const br of brands) {
  const nm = norm(br.name).slice(0, 9);
  const clicked = await p.evaluate((nm) => {
    const els = [...document.querySelectorAll('.grid [role=button], .grid button, [data-testid=tpl-card]')];
    const e = els.find(x => (x.textContent||'').toLowerCase().replace(/[^a-z0-9]/g,'').includes(nm));
    if (e) { e.click(); return (e.textContent||'').slice(0,20); } return null;
  }, nm);
  if (!clicked) { console.log('NOCARD', br.id); res.push({id: br.id, error: 'no card'}); continue; }
  await new Promise(r=>setTimeout(r,1500));
  await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/^preview$/i.test((e.textContent||'').trim())); if(t) t.click(); });
  await new Promise(r=>setTimeout(r,1400));
  const info = await p.evaluate(() => {
    const sc = [...document.querySelectorAll('div')].filter(d => d.scrollHeight > d.clientHeight + 200 && d.clientHeight > 300).sort((a,b)=>b.scrollHeight-a.scrollHeight)[0];
    const imgs = [...document.querySelectorAll('img')];
    const h = [...document.querySelectorAll('h1,h2')].map(e=>(e.textContent||'').trim()).filter(Boolean).slice(0,14);
    return { sh: sc ? sc.scrollHeight : 0, broken: imgs.filter(i=>i.naturalWidth===0 && !/emoji/.test(i.getAttribute('src')||'')).length, imgs: imgs.length, heads: h };
  });
  const file = `/downloads/s21-${br.id}.png`;
  await p.screenshot({ path: file });
  res.push({ id: br.id, name: br.name, ...info, file });
  console.log(br.id, 'h', info.sh, 'broken', info.broken, 'imgs', info.imgs, '|', info.heads.slice(0,5).join(' / ').slice(0,110));
  await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/close pre/i.test((e.textContent||'').trim())); if(t) t.click(); });
  await new Promise(r=>setTimeout(r,600));
  await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); });
  await new Promise(r=>setTimeout(r,800));
  await p.evaluate(() => { const c=[...document.querySelectorAll('button')].find(e=>/^fast food/i.test((e.textContent||'').trim())); if(c) c.click(); });
  await new Promise(r=>setTimeout(r,600));
}
fs.writeFileSync('/tmp/shots22.json', JSON.stringify(res,null,1));
await b.close(); console.log('done', res.length);
