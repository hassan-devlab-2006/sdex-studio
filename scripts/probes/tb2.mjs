import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox','--disable-dev-shm-usage'] });
const p = await b.newPage();
await p.setViewport({ width: 1400, height: 900 });
await p.goto('https://www.tacobell.com/', { waitUntil: 'domcontentloaded', timeout: 40000 });
await new Promise(r=>setTimeout(r,3500));
const d = await p.evaluate(() => {
  const clean=(s)=>(s||'').replace(/\s+/g,' ').trim();
  const hs=[...document.querySelectorAll('h1,h2,h3')].map(e=>({t:clean(e.textContent),lvl:+e.tagName[1],top:Math.round(e.getBoundingClientRect().top+window.scrollY)})).filter(x=>x.t&&x.t.length<90&&x.top>=0).sort((a,c)=>a.top-c.top).map(x=>`h${x.lvl}: ${x.t}`);
  const nav=[...document.querySelectorAll('header a, nav a')].map(e=>clean(e.textContent)).filter(t=>t&&t.length<40);
  return {title:document.title, headings:hs, nav:[...new Set(nav)].slice(0,30)};
});
console.log(JSON.stringify(d,null,1).slice(0,2500));
await b.close();
