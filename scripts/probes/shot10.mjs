import fs from 'node:fs';
import pptr from 'puppeteer-core';
const code = fs.readFileSync('/tmp/last-code.txt', 'utf8').trim();
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const w of [1440, 1280]) {
  const p = await b.newPage();
  await p.setViewport({ width: w, height: 900 });
  await p.goto('https://sdex-studio.vercel.app/', { waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 900));
  await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /Open with a code/i.test(y.textContent || '')); x && x.click(); });
  await new Promise(r => setTimeout(r, 300));
  const i = await p.$('input[aria-label="Connection code"]');
  if (i) await i.type(code);
  await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /Open project/i.test(y.textContent || '')); x && x.click(); });
  await new Promise(r => setTimeout(r, 2500));
  await p.evaluate(() => { const x = [...document.querySelectorAll('button')].find(y => /Start building/i.test(y.textContent || '')); x && x.click(); });
  await new Promise(r => setTimeout(r, 900));
  await p.evaluate(() => { const x = document.querySelector('button[aria-label="Show components panel"]'); x && x.click(); });
  await p.evaluate(() => { const x = document.querySelector('button[aria-label="Expand sidebar"]'); x && x.click(); });
  await new Promise(r => setTimeout(r, 400));
  // select a real element so the right panel shows element properties
  const sel = await p.evaluate(() => {
    const el = [...document.querySelectorAll('[data-forge-id]')].find(e => /TEXT|HEADING|BUTTON/i.test(e.getAttribute('data-forge-type') || ''));
    if (!el) return 'none';
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x + Math.min(r.width / 2, 40)), y: Math.round(r.y + Math.min(r.height / 2, 12)), t: el.getAttribute('data-forge-type') };
  });
  if (sel && sel !== 'none') { await p.mouse.click(sel.x, sel.y); await new Promise(r => setTimeout(r, 500)); }
  console.log(w, 'selected', JSON.stringify(sel));
  await p.screenshot({ path: `/downloads/shell2-${w}.png` });
  const state = await p.evaluate(() => {
    const rail = document.querySelector('nav[aria-label="Workspace"]');
    const left = document.querySelector('aside[aria-label="Project controls"]');
    return {
      railWidth: rail ? getComputedStyle(rail).width : 'none',
      leftWidth: left ? getComputedStyle(left).width : 'none',
      leftLeft: left ? getComputedStyle(left).left : 'none',
      tabsLeft: [...document.querySelectorAll('aside[aria-label="Project controls"] button')].filter(b => /^(Components|Layers|Theme)$/.test((b.textContent || '').trim())).length,
      searchBoxes: document.querySelectorAll('aside[aria-label="Project controls"] input[aria-label="Search pieces and layers"]').length,
      propGroups: [...document.querySelectorAll('aside[aria-label="Properties"] section button[aria-expanded]')].map(b => (b.textContent || '').trim().slice(0, 24)),
      emptyBox: !!document.querySelector('aside[aria-label="Properties"]')?.textContent?.includes('Nothing selected'),
      floatCoach: !!document.querySelector('[data-testid="first-run-coach-float"]'),
      barHint: !!document.querySelector('footer [data-testid="first-run-coach"]'),
    };
  });
  console.log(w, JSON.stringify(state));
  await p.evaluate(() => { const x = document.querySelector('button[aria-label="Collapse sidebar"]'); x && x.click(); });
  await new Promise(r => setTimeout(r, 600));
  const col = await p.evaluate(() => {
    const rail = document.querySelector('nav[aria-label="Workspace"]');
    const left = document.querySelector('aside[aria-label="Project controls"]');
    return { railWidth: rail ? getComputedStyle(rail).width : 'none', leftLeft: left ? getComputedStyle(left).left : 'none', labels: [...document.querySelectorAll('nav[aria-label="Workspace"] span')].filter(s => /^(Projects|Library|Agents|Characters|Plans|Settings|Help)$/.test((s.textContent||'').trim()) && s.getBoundingClientRect().width > 0).length };
  });
  console.log(w, 'collapsed', JSON.stringify(col));
  await p.screenshot({ path: `/downloads/shell2-collapsed-${w}.png` });
  await p.close();
}
await b.close();
console.log('ok');
