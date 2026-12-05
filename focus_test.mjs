import pptr from 'puppeteer-core';
const tag = process.argv[2] || 'now';
const BASE = process.argv[3] || 'http://localhost:3000';
const sl = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080 });
await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
await p.evaluate(() => { try { localStorage.clear(); } catch {} });
await p.goto(BASE + '/', { waitUntil: 'networkidle2' });
await sl(5000);
const dlg = await p.evaluate(() => {
  const d = document.querySelector('[role="dialog"], dialog, [aria-modal="true"]');
  return d ? (d.innerText || '').replace(/\s+/g, ' ').slice(0, 120) : null;
});
console.log('dialog:', JSON.stringify(dlg));
for (let i = 0; i < 4; i++) await p.keyboard.press('Tab');
await sl(400);
const ring = await p.evaluate(() => {
  const el = document.activeElement;
  if (!el) return null;
  const cs = getComputedStyle(el);
  return { tag: el.tagName, label: (el.getAttribute('aria-label') || el.innerText || '').replace(/\s+/g, ' ').slice(0, 30), outline: `${cs.outlineWidth} ${cs.outlineStyle} ${cs.outlineColor}`, shadow: cs.boxShadow.slice(0, 80), radius: cs.borderRadius };
});
console.log('focused:', JSON.stringify(ring));
await p.screenshot({ path: `/downloads/${tag}-focus-ring.png` });
await b.close();
