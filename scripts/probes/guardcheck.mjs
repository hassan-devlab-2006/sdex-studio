import pptr from 'puppeteer-core';
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.argv[2] || 'http://127.0.0.1:3100';
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080 });
const say = (...a) => console.log(...a);
try {
  await p.goto(BASE + '/', { waitUntil: 'networkidle2' });
  await sl(6000);
  say('cookie present:', await p.evaluate(() => document.cookie.includes('forge_token=')));
  const proxied = await p.evaluate(async () => {
    const res = await fetch('/api/v1/import?session=c_guardtest001&list=1');
    return { status: res.status, body: (await res.text()).slice(0, 80) };
  });
  say('app fetch through the interceptor:', JSON.stringify(proxied));
  say('editor on screen:', await p.evaluate(() => Boolean(document.querySelector('[data-testid="import-project"]'))));
  await p.evaluate(() => document.querySelector('[data-testid="import-project"]')?.click());
  await sl(800);
  await p.evaluate((v) => { const el = document.querySelector('[data-testid="import-url"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); }, 'https://github.com/sindresorhus/p-limit');
  await sl(500);
  const state = await p.evaluate(() => {
    const input = document.querySelector('[data-testid="import-url"]');
    const clone = [...document.querySelectorAll('button')].find((e) => /^clone$/i.test((e.innerText || '').trim()));
    return { value: input?.value, disabled: clone?.disabled ?? null };
  });
  say('input and button:', JSON.stringify(state));
  await p.evaluate(() => { const el = [...document.querySelectorAll('button')].find((e) => /^clone$/i.test((e.innerText || '').trim())); el?.click(); });
  const until = Date.now() + 90000;
  let done = null;
  while (Date.now() < until) { done = await p.evaluate(() => document.querySelector('[data-testid="import-done"]')?.innerText ?? document.querySelector('[data-testid="import-failed"]')?.innerText ?? null); if (done) break; await sl(1000); }
  say('import result:', done?.replace(/\n+/g, ' | '));
  const browse = await p.evaluate(() => { const el = document.querySelector('[data-testid="import-browse"]'); if (!el) return false; el.click(); return true; });
  say('browse clicked:', browse);
  await sl(4000);
  say('tree files:', await p.evaluate(() => document.querySelectorAll('[data-testid="import-file"]').length));
  await p.evaluate(() => { const el = [...document.querySelectorAll('[data-testid="import-file"]')].find((e) => /readme\.md$/i.test(e.textContent || '')); el?.click(); });
  await sl(3000);
  say('file lines shown:', await p.evaluate(() => document.querySelectorAll('[data-testid="import-browser"] tbody tr').length));
  say('first line:', await p.evaluate(() => document.querySelector('[data-testid="import-browser"] tbody tr')?.innerText));
  await p.screenshot({ path: '/downloads/import-browse.png' });
} catch (e) {
  say('FAILED', e.message);
} finally {
  await b.close();
}
