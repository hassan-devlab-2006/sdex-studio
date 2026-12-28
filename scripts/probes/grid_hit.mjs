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
  const panes = [...document.querySelectorAll('[data-preview-body]')];
  const out = [];
  panes.forEach((pn, i) => {
    const r = pn.getBoundingClientRect();
    const rows = [];
    for (let fx = 0.3; fx <= 0.91; fx += 0.2) {
      for (let fy = 0.3; fy <= 0.81; fy += 0.25) {
        const x = r.left + r.width * fx, y = r.top + r.height * fy;
        const hit = document.elementFromPoint(x, y);
        const host = hit ? hit.closest('[data-forge-id]') : null;
        rows.push(`${fx.toFixed(1)},${fy.toFixed(2)}:${hit ? hit.tagName : '-'}/${host ? host.getAttribute('data-forge-type') : 'none'}`);
      }
    }
    out.push({ pane: i, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], rows });
  });
  return out;
}), null, 1));
await b.close();
