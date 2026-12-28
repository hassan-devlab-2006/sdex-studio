import fs from 'node:fs';
import pptr from 'puppeteer-core';
const code = fs.readFileSync('/tmp/last-code.txt', 'utf8').trim();
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 900 });
await p.goto('https://sdex-studio.vercel.app/', { waitUntil: 'networkidle2' });
await new Promise(r => setTimeout(r, 900));
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /Open with a code/i.test(y.textContent || '')); x && x.click(); });
await new Promise(r => setTimeout(r, 400));
const i = await p.$('input[aria-label="Connection code"]');
if (i) await i.type(code);
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /Open project/i.test(y.textContent || '')); x && x.click(); });
await new Promise(r => setTimeout(r, 2600));
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /Start building/i.test(y.textContent || '')); x && x.click(); });
await new Promise(r => setTimeout(r, 1200));
// click a real insert preset to trigger the editor's flash() toast
const clicked = await p.evaluate(() => {
  const btn = [...document.querySelectorAll('aside[aria-label="Project controls"] button')].find(b => (b.textContent || '').trim() === 'Navbar');
  if (btn) { btn.click(); return true; }
  return false;
});
await new Promise(r => setTimeout(r, 700));
const toast = await p.evaluate(() => {
  const el = document.querySelector('ol[data-radix-toast-viewport], [data-radix-toast-viewport]');
  const root = document.querySelector('li[role="status"], [role="status"]');
  return { viewport: !!el, text: root ? (root.textContent || '').trim() : null, li: document.querySelectorAll('li').length };
});
console.log('insert clicked', clicked, JSON.stringify(toast));
await p.screenshot({ path: '/downloads/rx-toast.png' });
await p.keyboard.down('Control'); await p.keyboard.press('KeyZ'); await p.keyboard.up('Control');
await new Promise(r => setTimeout(r, 600));
await b.close();
console.log('ok');
