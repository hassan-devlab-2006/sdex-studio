import pptr from 'puppeteer-core';
const sl = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080 });
const mc = async (src) => { const box = await p.evaluate((s) => { const el = new Function(s)(); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, src); if (!box) return null; await p.mouse.click(box.x, box.y); return box; };
await p.goto('http://localhost:3000/', { waitUntil: 'networkidle2' });
await sl(4000);
await mc(`return [...document.querySelectorAll('button')].find(e => /^start building$/i.test((e.innerText||'').trim()))`);
await sl(9000);
console.log(JSON.stringify(await p.evaluate(() => {
  const all = [...document.querySelectorAll('[data-preview-body]')];
  return {
    editorChrome: { tryToggle: !!document.querySelector('[data-testid="try-toggle"]'), panels: !!document.querySelector('[aria-label="Project controls"]'), props: !!document.querySelector('[aria-label="Properties"]') },
    panes: all.map((pn, i) => { const r = pn.getBoundingClientRect(); return { i, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], blocks: pn.querySelectorAll('[data-forge-id]').length }; }),
    visibleTop: (() => { const el = document.elementFromPoint(960, 400); return el ? el.tagName + '.' + String(el.className || '').slice(0, 40) : null; })(),
  };
}), null, 1));
await p.screenshot({ path: '/downloads/state-after-start.png' });
await b.close();
