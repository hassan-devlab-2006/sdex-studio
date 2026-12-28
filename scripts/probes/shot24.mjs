import fs from 'node:fs';
import pptr from 'puppeteer-core';
const code = fs.readFileSync('/tmp/last-code.txt', 'utf8').trim();
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 1000 });
const clickText = async (re) => p.evaluate((src) => {
  const r = new RegExp(src, 'i');
  const el = [...document.querySelectorAll('button,a,[role="tab"]')].find(y => r.test((y.textContent || '').trim()));
  if (el) { el.click(); return true; } return false;
}, re.source);

await p.goto('https://sdex-studio.vercel.app/', { waitUntil: 'networkidle2' });
await sleep(1200);
await p.screenshot({ path: '/downloads/align-before-projects.png', fullPage: true });
console.log('projects shot');
console.log('templates clicked', await clickText(/^Templates$/));
await sleep(1000);
await p.screenshot({ path: '/downloads/align-before-templates.png', fullPage: true });

// open project by code
await p.goto('https://sdex-studio.vercel.app/', { waitUntil: 'networkidle2' });
await sleep(900);
await clickText(/Open with a code/);
await sleep(400);
const i = await p.$('input[aria-label="Connection code"]');
if (i) await i.type(code);
await clickText(/Open project/);
await sleep(2600);
await clickText(/Start building/);
await sleep(1400);
await p.keyboard.press('Escape');
await sleep(600);
await p.screenshot({ path: '/downloads/align-before-nosel.png' });
console.log('no-selection shot');

// text node selected
const pick = async (typeRe) => p.evaluate((src) => {
  const r = new RegExp(src, 'i');
  const el = [...document.querySelectorAll('[data-forge-id]')].find(e => r.test(e.getAttribute('data-forge-type') || ''));
  if (!el) return null;
  const b = el.getBoundingClientRect();
  return { x: Math.round(b.x + Math.min(b.width / 2, 80)), y: Math.round(b.y + Math.min(b.height / 2, 8)) };
}, typeRe.source);
const t = await pick(/heading|text|paragraph/);
console.log('text target', JSON.stringify(t));
if (t) { await p.mouse.click(t.x, t.y); await sleep(700); }
await p.screenshot({ path: '/downloads/align-before-text.png' });
console.log('text shot');

const c = await pick(/section|container|group|frame|div/);
console.log('container target', JSON.stringify(c));
if (c) { await p.mouse.click(c.x, c.y); await sleep(700); }
await p.screenshot({ path: '/downloads/align-before-container.png' });
console.log('container shot');

// quick edit on the text node again
if (t) { await p.mouse.click(t.x, t.y); await sleep(600); }
const hasEdit = await p.$('[data-testid="sb-edit"]');
if (hasEdit) { await hasEdit.click(); await sleep(700); }
await p.screenshot({ path: '/downloads/align-before-quickedit.png' });
console.log('quickedit shot');
await p.keyboard.press('Escape'); await sleep(400);

// theme view
const themeBtn = await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>(y.textContent||'').trim()==='Theme'); if(el){el.click(); return true;} return false; });
console.log('theme clicked', themeBtn);
await sleep(700);
await p.screenshot({ path: '/downloads/align-before-theme.png' });

// export dialog
await p.evaluate(() => { const el=[...document.querySelectorAll('button')].find(y=>(y.textContent||'').trim()==='Export'); if(el) el.click(); });
await sleep(900);
await p.screenshot({ path: '/downloads/align-before-export.png' });
console.log('export shot');
await b.close();
console.log('done');
