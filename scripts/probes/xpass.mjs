import puppeteer from 'puppeteer-core';
const apps = [
  ['booking', 3401, ['/', '/results', '/about']],
  ['chat', 3402, ['/']],
  ['fintech', 3403, ['/']],
  ['learn', 3404, ['/', '/catalog', '/pricing']],
  ['media', 3405, ['/']],
  ['shop', 3406, ['/', '/shop', '/cart']],
];
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
for (const [fam, port, routes] of apps) {
  for (const r of routes) {
    const p = await b.newPage();
    await p.setViewport({ width: 1280, height: 2400 });
    try {
      await p.goto(`http://localhost:${port}${r}`, { waitUntil: 'networkidle2', timeout: 30000 });
      await new Promise(s=>setTimeout(s,1200));
      const name = r === '/' ? 'home' : r.slice(1);
      await p.screenshot({ path: `/downloads/xp-${fam}-${name}.png` });
      const probe = await p.evaluate(() => {
        const t = document.body.innerText;
        return {
          entity: /&[a-z]+;/.test(t),
          demoWords: /\b(demo|template|sample|mock|preview|lorem)\b/i.test(t),
          trunc: [...document.querySelectorAll('body *')].filter(e=>e.children.length===0).some(e=>{const x=(e.textContent||'').trim(); return x.length>40 && /[a-z]$/.test(x) && !/\.|!|\?|:$/.test(x);}),
        };
      });
      console.log(fam, r, JSON.stringify(probe));
    } catch (e) { console.log(fam, r, 'ERR', String(e).slice(0,120)); }
    await p.close();
  }
}
await b.close();
