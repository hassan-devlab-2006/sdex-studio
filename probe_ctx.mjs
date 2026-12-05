import pptr from 'puppeteer-core';
const sl = (ms) => new Promise(r => setTimeout(r, ms));
const BASE = process.argv[2] || 'http://localhost:3000';
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080 });
const mc = async (src) => {
  const box = await p.evaluate((s) => { const el = new Function(s)(); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, text: (el.innerText||'').slice(0,20) }; }, src);
  if (!box) return null; await p.mouse.click(box.x, box.y); return box;
};
await p.goto(BASE + '/', { waitUntil: 'networkidle2' });
await sl(4000);
console.log('clicked', JSON.stringify(await mc(`return [...document.querySelectorAll('button')].find(e => /^start building$/i.test((e.innerText||'').trim()))`)));
await sl(7000);
console.log(JSON.stringify(await p.evaluate(() => {
  const frames = [...document.querySelectorAll('iframe')].map(f => ({ src: (f.src||'').slice(0,60), w: Math.round(f.getBoundingClientRect().width), h: Math.round(f.getBoundingClientRect().height) }));
  const panes = [...document.querySelectorAll('[data-preview-body]')].map(pn => {
    const r = pn.getBoundingClientRect();
    const inShadow = pn.getRootNode() !== document;
    const hit = document.elementFromPoint(r.left + r.width/2, r.top + r.height/2);
    return { rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], inShadow, rootIsDoc: pn.getRootNode() === document, hitTag: hit ? hit.tagName : null, hitCls: hit ? String(hit.className||'').slice(0,40) : null };
  });
  return { frames, panes, hasEditor: !!document.querySelector('[data-testid="try-toggle"]'), shadowHosts: [...document.querySelectorAll('*')].filter(e => e.shadowRoot).length };
}), null, 1));
await p.screenshot({ path: '/downloads/ctx-probe.png' });
await b.close();
