import pptr from 'puppeteer-core';
const sl = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080 });
const mc = async (src) => { const box = await p.evaluate((s) => { const el = new Function(s)(); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, src); if (!box) return null; await p.mouse.click(box.x, box.y); return box; };
await p.goto('http://localhost:3000/', { waitUntil: 'networkidle2' });
await sl(4000);
await mc(`return [...document.querySelectorAll('button')].find(e => /^start building$/i.test((e.innerText||'').trim()))`);
await sl(8000);
console.log(JSON.stringify(await p.evaluate(() => {
  const pane = document.querySelectorAll('[data-preview-body]')[0];
  const out = [];
  const texts = [...pane.querySelectorAll('[data-forge-type="Text"], [data-forge-type="Button"], [data-forge-type="Heading"]')].slice(0, 5);
  for (const el of texts) {
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const hit = document.elementFromPoint(x, y);
    const host = hit ? hit.closest('[data-forge-id]') : null;
    out.push({ id: el.getAttribute('data-forge-id'), type: el.getAttribute('data-forge-type'), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], hitTag: hit?.tagName, hitCls: String(hit?.className || '').slice(0, 30), hostId: host?.getAttribute('data-forge-id') ?? null, same: host === el });
  }
  return out;
}), null, 1));
await b.close();
