import pptr from 'puppeteer-core';
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 950 });
await p.goto('http://localhost:3000/', { waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 4000));
const out = await p.evaluate(() => {
  const btns = [...document.querySelectorAll('button')].filter(e => /export|save changes/i.test(e.innerText || ''));
  return btns.map(e => { const cs = getComputedStyle(e); return { text: (e.innerText||'').trim(), cls: e.className.slice(0, 160), color: cs.color, bg: cs.backgroundColor, childColor: e.firstElementChild ? getComputedStyle(e.firstElementChild).color : null }; });
});
console.log(JSON.stringify(out, null, 1).slice(0, 1200));
const root = await p.evaluate(() => { const cs = getComputedStyle(document.documentElement); return { bg0: cs.getPropertyValue('--bg-0'), fg1: cs.getPropertyValue('--fg-1'), line1: cs.getPropertyValue('--line-1') }; });
console.log('vars', JSON.stringify(root));
await b.close();
