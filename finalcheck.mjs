import puppeteer from 'puppeteer-core';
const BASE = 'https://tessera-sample.vercel.app';
const pages = [['landing','/'],['pricing','/pricing'],['docs','/docs'],['changelog','/changelog'],['login','/login'],['signup','/signup'],['404','/nope-not-here']];
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const out = { consoleErrors: [], bad: [], links: {} };
for (const theme of ['dark','light']) {
  const p = await b.newPage();
  await p.setViewport({ width: 1440, height: 900 });
  p.on('console', m => { if (m.type() === 'error') out.consoleErrors.push(theme + ' ' + m.text().slice(0,140)); });
  p.on('response', r => { const s = r.status(); if (s >= 400) out.bad.push(theme + ' ' + s + ' ' + r.url().replace(BASE,'')); });
  for (const [name, path] of pages) {
    await p.evaluateOnNewDocument((t) => { try { localStorage.setItem('tessera-theme', t); } catch(e){} }, theme);
    await p.goto(BASE + path, { waitUntil: 'networkidle2' });
    await new Promise(r => setTimeout(r, 400));
    const themeNow = await p.evaluate(() => document.documentElement.dataset.theme);
    await p.screenshot({ path: `/downloads/final-${name}-${theme}.png`, fullPage: true });
    if (name === 'landing') {
      out.links[theme] = await p.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')));
      out.themeNow = themeNow;
    }
  }
  await p.close();
}
// click test: Start free -> /signup, and topbar links
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
await p.goto(BASE + '/', { waitUntil: 'networkidle2' });
const clicked = await p.evaluate(() => {
  const a = [...document.querySelectorAll('a[href="/signup"]')][0];
  if (!a) return 'no-signup-link';
  a.click(); return 'clicked';
});
await new Promise(r => setTimeout(r, 1200));
out.afterClick = p.url();
// theme toggle click
const t = await b.newPage();
await t.setViewport({ width: 1440, height: 900 });
await t.goto(BASE + '/', { waitUntil: 'networkidle2' });
const before = await t.evaluate(() => document.documentElement.dataset.theme);
await t.click('button[aria-label="Toggle light and dark theme"]');
await new Promise(r => setTimeout(r, 300));
const after = await t.evaluate(() => document.documentElement.dataset.theme);
out.toggle = before + '->' + after;
await t.screenshot({ path: '/downloads/final-toggle-light.png' });
await b.close();
console.log(JSON.stringify(out, null, 1).slice(0, 2500));
