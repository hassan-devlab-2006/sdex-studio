import pptr from 'puppeteer-core';
const sl = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 950 });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 160)));
const st = () => p.evaluate(() => ({
  home: Boolean(document.querySelector('[data-testid="home"]')),
  lib: Boolean(document.querySelector('aside[aria-label="Library"]')),
  bar: Boolean(document.querySelector('[data-testid="selection-bar"]')),
  dialog: Boolean(document.querySelector('[data-testid="leave-dialog"]')),
}));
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

await p.goto('https://sdex-studio.vercel.app/', { waitUntil: 'networkidle2' });
await sl(4000);
console.log('start', JSON.stringify(await st()));
await mc(`return [...document.querySelectorAll('button')].find(e => /^start building$/i.test((e.innerText||'').trim()))`);
await sl(1800);
await mc(`return [...document.querySelectorAll('nav[aria-label="Sections"] button')].find(e => /^templates/i.test((e.innerText||'').trim()))`);
await sl(2500);
await mc(`return [...document.querySelectorAll('div[role="button"]')].filter(e => e.getBoundingClientRect().width > 200)[0]`);
await sl(8000);
console.log('editor', JSON.stringify(await st()));
await p.screenshot({ path: '/downloads/after-editor-project.png' });

console.log('pick', await mc(`return [...document.querySelectorAll('[data-forge-id]')].filter(e => { const t=(e.innerText||'').trim(); const r=e.getBoundingClientRect(); return t.length>2 && t.length<45 && r.width>70 && r.height>12 && r.top>140 && r.top<900; })[3]`));
await sl(1500);
console.log('edit', await mc(`return document.querySelector('[data-testid="sb-edit"]')`));
await sl(2200);
console.log('popup', JSON.stringify(await st()), await p.evaluate(() => document.querySelectorAll('input[type="color"]').length));
await p.screenshot({ path: '/downloads/after-editor-editpopup.png' });

await mc(`return [...document.querySelectorAll('button')].find(e => (e.getAttribute('aria-label')||'') === 'Close' && e.getBoundingClientRect().width>0)`);
await sl(1200);
console.log('library btn', await mc(`return [...document.querySelectorAll('button')].find(e => /^library$/i.test((e.innerText||'').trim()))`));
await sl(2500);
console.log('panel', JSON.stringify(await st()));
console.log('lib section', await mc(`return [...document.querySelectorAll('aside[aria-label="Library"] button')].find(e => /^templates$/i.test((e.innerText||'').trim()))`));
await sl(2000);
console.log('lib card', await mc(`return [...document.querySelectorAll('aside[aria-label="Library"] div[role="button"]')][1]`));
await sl(3000);
console.log('lib', JSON.stringify(await st()));
await p.screenshot({ path: '/downloads/after-library-template.png' });
console.log('ERR', JSON.stringify(errs.slice(0, 4)));
await b.close();
