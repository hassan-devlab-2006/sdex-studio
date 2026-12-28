import pptr from 'puppeteer-core';
const BASE = process.argv[2] || 'http://localhost:3000';
const sl = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 950 });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
const mc = async (src) => {
  const box = await p.evaluate((s) => {
    const el = new Function(s)();
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    return { x: r.left + Math.min(r.width / 2, 260), y: r.top + Math.min(r.height / 2, 140), text: (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40) };
  }, src);
  if (!box) return null;
  await p.mouse.click(box.x, box.y);
  return box.text;
};
const state = () => p.evaluate(() => ({ home: Boolean(document.querySelector('[data-testid="home"]')), frames: document.querySelectorAll('[data-preview-body]').length }));

await p.goto(BASE + '/', { waitUntil: 'networkidle2' });
await sl(3000);
await mc(`return [...document.querySelectorAll('button')].find(e => /^start building$/i.test((e.innerText||'').trim()))`);
await sl(1200);
await mc(`return [...document.querySelectorAll('nav[aria-label="Sections"] button')].find(e => /^templates/i.test((e.innerText||'').trim()))`);
await sl(1500);
await mc(`return [...document.querySelectorAll('div[role="button"]')].filter(e => e.getBoundingClientRect().width > 200)[0]`);
await sl(6000);
console.log('after A', JSON.stringify(await state()));
// back home, second project from another template
await mc(`return [...document.querySelectorAll('button')].find(e => /^sdex/i.test((e.innerText||'').trim()) && e.getBoundingClientRect().top < 60)`);
await sl(1500);
const dlg = await p.$('[data-testid="leave-discard"]'); if (dlg) { await dlg.click(); await sl(1200); }
console.log('home again', JSON.stringify(await state()));
await mc(`return [...document.querySelectorAll('nav[aria-label="Sections"] button')].find(e => /^templates/i.test((e.innerText||'').trim()))`);
await sl(1500);
await mc(`return [...document.querySelectorAll('div[role="button"]')].filter(e => e.getBoundingClientRect().width > 200)[1]`);
await sl(6000);
console.log('after B', JSON.stringify(await state()));
await p.screenshot({ path: '/downloads/drag-0-before.png' });
await b.close();
