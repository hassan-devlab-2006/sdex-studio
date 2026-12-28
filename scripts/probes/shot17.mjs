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
// account menu
await p.click('[data-testid="account-menu"]');
await new Promise(r => setTimeout(r, 500));
await p.screenshot({ path: '/downloads/rx-account-menu.png' });
const menu = await p.evaluate(() => {
  const items = [...document.querySelectorAll('[role="menuitem"]')].map(e => (e.textContent || '').trim());
  return { items, role: !!document.querySelector('[role="menu"]') };
});
console.log('menu', JSON.stringify(menu));
await p.keyboard.press('Escape');
await new Promise(r => setTimeout(r, 300));
const closed = await p.evaluate(() => !document.querySelector('[role="menu"]'));
console.log('escape closes menu:', closed);
// tooltip on a rail item
const rail = await p.$('nav[aria-label="Workspace"] button');
if (rail) { await rail.hover(); await new Promise(r => setTimeout(r, 900)); }
await p.screenshot({ path: '/downloads/rx-tooltip.png' });
const tip = await p.evaluate(() => { const t = document.querySelector('[role="tooltip"]'); return t ? (t.textContent || '').trim() : null; });
console.log('tooltip', JSON.stringify(tip));
// toast: trigger a real one via undo/redo flash (drag mode change flashes)
await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(b => (b.textContent || '').trim() === 'Copy'); x && x.click(); });
await new Promise(r => setTimeout(r, 400));
await p.evaluate(() => { const el = [...document.querySelectorAll('[data-forge-id]')].find(e => /TEXT|HEADING/i.test(e.getAttribute('data-forge-type') || '')); if (el) { const r = el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.x + 10, clientY: r.y + 10 })); } });
await new Promise(r => setTimeout(r, 400));
await p.screenshot({ path: '/downloads/rx-toast.png' });
const toastEl = await p.evaluate(() => { const t = document.querySelector('[data-radix-toast-viewport], [role="status"]'); return t ? t.outerHTML.slice(0, 120) : null; });
console.log('toast region', JSON.stringify(toastEl));
await b.close();
console.log('ok');
