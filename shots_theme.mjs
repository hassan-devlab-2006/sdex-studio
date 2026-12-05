import pptr from 'puppeteer-core';
const tag = process.argv[2] || 'before';
const BASE = process.argv[3] || 'https://sdex-studio.vercel.app';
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
await p.goto(BASE + '/', { waitUntil: 'networkidle2' });
await sl(4000);
await mc(`return [...document.querySelectorAll('button')].find(e => /^start building$/i.test((e.innerText||'').trim()))`);
await sl(1500);
await mc(`return [...document.querySelectorAll('nav[aria-label="Sections"] button')].find(e => /^templates/i.test((e.innerText||'').trim()))`);
await sl(2500);
await mc(`return [...document.querySelectorAll('div[role="button"]')].filter(e => e.getBoundingClientRect().width > 200)[0]`);
await sl(8000);
console.log('p1', JSON.stringify(await p.evaluate(() => ({ home: Boolean(document.querySelector('[data-testid="home"]')), frames: document.querySelectorAll('[data-preview-body]').length }))));
await p.screenshot({ path: `/downloads/${tag}-theme-editor.png` });

// library
await mc(`return [...document.querySelectorAll('button')].find(e => /^library$/i.test((e.innerText||'').trim()))`);
await sl(2000);
await mc(`return [...document.querySelectorAll('aside[aria-label="Library"] button')].find(e => /^templates$/i.test((e.innerText||'').trim()))`);
await sl(1500);
await p.screenshot({ path: `/downloads/${tag}-theme-library.png` });
await mc(`return document.querySelector('aside[aria-label="Library"] button[aria-label="Close"], aside[aria-label="Library"] .lucide-x') || [...document.querySelectorAll('aside[aria-label="Library"] button')].find(e => (e.innerText||'').trim() === '×')`);
await sl(800);

// studio room
await p.goto(BASE + '/studio', { waitUntil: 'domcontentloaded' });
await sl(9000);
await p.screenshot({ path: `/downloads/${tag}-theme-studio.png` });
console.log('ERR', JSON.stringify(errs.slice(0, 4)));
await b.close();
