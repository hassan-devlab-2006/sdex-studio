import pptr from 'puppeteer-core';
const tag = process.argv[2] || 'before';
const BASE = process.argv[3] || 'http://localhost:3000';
const sl = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080 });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
const mc = async (src) => {
  const box = await p.evaluate((s) => {
    const el = new Function(s)();
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, text: (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40) };
  }, src);
  if (!box) return null;
  await p.mouse.click(box.x, box.y);
  return box.text;
};
await p.goto(BASE + '/', { waitUntil: 'networkidle2' });
await sl(4000);
await mc(`return [...document.querySelectorAll('button')].find(e => /^start building$/i.test((e.innerText||'').trim()))`);
await sl(1500);
await mc(`return [...document.querySelectorAll('nav[aria-label="Sections"] button')].find(e => /^templates/i.test((e.innerText||'').trim()))`);
await sl(2500);
await mc(`return [...document.querySelectorAll('div[role="button"]')].filter(e => e.getBoundingClientRect().width > 200)[0]`);
await sl(8000);
const navPick = `return [...document.querySelectorAll('[data-preview-body] [data-forge-id]')].find(e => /^(locations|menu|about|pricing)$/i.test((e.innerText||'').replace(/\\s+/g,' ').trim()))`;
const probe = () => p.evaluate(() => ({
  bar: Boolean(document.querySelector('[data-testid="selection-bar"], [aria-label="Selection"], [data-selection-bar]')),
  selected: document.querySelectorAll('[data-selected="true"]').length,
  visibleViews: [...document.querySelectorAll('[data-preview-body] [data-forge-id]')].filter(e => e.getBoundingClientRect().height > 0).length,
  bodyText: (document.querySelector('[data-preview-body]')?.innerText || '').replace(/\s+/g, ' ').slice(0, 90),
  menu: [...document.querySelectorAll('body *')].filter(e => /context|menu/i.test((e.getAttribute('data-testid') || '') + (e.getAttribute('role') || '')) && e.getBoundingClientRect().width > 60 && e.getBoundingClientRect().height > 20).map(e => (e.getAttribute('data-testid') || e.getAttribute('role'))).slice(0, 6),
}));
console.log('T0', JSON.stringify(await probe()));
console.log('nav found', await mc(navPick));
await sl(1200);
console.log('OFF', JSON.stringify(await probe()));
await p.screenshot({ path: `/downloads/${tag}-try-1-off.png` });
await mc(`return document.querySelector('[data-testid="try-toggle"]')`);
await sl(800);
console.log('toggle', await p.evaluate(() => document.querySelector('[data-testid="try-toggle"]')?.innerText));
console.log('nav2', await mc(navPick));
await sl(1500);
console.log('ON', JSON.stringify(await probe()));
await p.screenshot({ path: `/downloads/${tag}-try-2-on.png` });
console.log('ERR', JSON.stringify(errs.slice(0, 4)));
await b.close();
