import pptr from 'puppeteer-core';
const tag = process.argv[2] || 'before';
const sl = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
const errs = [];
p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
await p.goto('https://sdex-studio.vercel.app/', { waitUntil: 'networkidle2' });
await sl(3500);
await p.screenshot({ path: `/downloads/sec-${tag}-home.png` });
const texts = await p.evaluate(() => document.body.innerText.slice(0, 300));
const clicked = await p.evaluate(() => {
  const el = [...document.querySelectorAll('button,[role="button"],a')].find(e => /template|start|new project|blank/i.test(e.textContent || ''));
  if (el) { el.click(); return (el.textContent || '').trim().slice(0, 40); }
  return null;
});
await sl(4000);
await p.screenshot({ path: `/downloads/sec-${tag}-editor.png` });
const lib = await p.evaluate(() => {
  const el = [...document.querySelectorAll('button')].find(e => /library|build|add/i.test(e.getAttribute('aria-label') || e.textContent || ''));
  if (el) { el.click(); return (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40); }
  return null;
});
await sl(2500);
await p.screenshot({ path: `/downloads/sec-${tag}-library.png` });
await p.goto('https://sdex-studio.vercel.app/studio', { waitUntil: 'networkidle2' });
await sl(3000);
await p.screenshot({ path: `/downloads/sec-${tag}-studio.png` });
console.log('clicked:', clicked, 'lib:', lib);
console.log('ERR', JSON.stringify(errs.slice(0, 5)));
console.log('HOME_TEXT', JSON.stringify(texts.slice(0, 160)));
await b.close();
