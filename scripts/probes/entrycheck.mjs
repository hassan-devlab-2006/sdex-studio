import pptr from 'puppeteer-core';
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080 });
const errs = [];
p.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
await p.goto('http://127.0.0.1:3100/', { waitUntil: 'domcontentloaded' });
const look = async (ms) => {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      const seen = await p.evaluate(() => ({ entry: Boolean(document.querySelector('[data-testid="entry"]')), editor: Boolean(document.querySelector('[data-testid="import-project"]')), words: (document.querySelector('[data-testid="entry"]')?.innerText || '').replace(/\n+/g, ' | ').slice(0, 200) }));
      if (seen.entry || seen.editor) return seen;
    } catch { /* page reloading */ }
    await sl(700);
  }
  return { entry: false, editor: false, words: '' };
};
const first = await look(25000);
console.log('first paint:', JSON.stringify(first));
await p.screenshot({ path: '/downloads/entry-1.png' });
if (first.entry) {
  await p.type('[data-testid="entry-name"]', 'Hassan');
  await sl(500);
  await p.screenshot({ path: '/downloads/entry-2.png' });
  await p.keyboard.press('Enter');
  const after = await look(25000);
  console.log('after enter:', JSON.stringify(after));
  await p.evaluate(() => document.querySelector('[data-testid="account-menu"]')?.click());
  await sl(900);
  const menu = await p.evaluate(() => [...document.querySelectorAll('button')].map((e) => (e.innerText || '').trim()).filter((t) => t && t.length < 22).slice(0, 10));
  console.log('menu words:', JSON.stringify(menu));
  await p.screenshot({ path: '/downloads/entry-3.png' });
}
console.log('errors:', JSON.stringify(errs.slice(0, 3)));
await b.close();
