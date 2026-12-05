import pptr from 'puppeteer-core';
const BASE = process.argv[2] || 'http://localhost:3000';
const sl = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 950 });
const mc = async (src) => {
  const box = await p.evaluate((s) => {
    const el = new Function(s)();
    if (!el) return null;
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    return { x: r.left + Math.min(r.width / 2, 260), y: r.top + Math.min(r.height / 2, 140) };
  }, src);
  if (!box) return null;
  await p.mouse.click(box.x, box.y);
};
await p.goto(BASE + '/', { waitUntil: 'networkidle2' });
await sl(3000);
await mc(`return [...document.querySelectorAll('button')].find(e => /^start building$/i.test((e.innerText||'').trim()))`);
await sl(1200);
await mc(`return [...document.querySelectorAll('nav[aria-label="Sections"] button')].find(e => /^templates/i.test((e.innerText||'').trim()))`);
await sl(1500);
await mc(`return [...document.querySelectorAll('div[role="button"]')].filter(e => e.getBoundingClientRect().width > 200)[0]`);
await sl(6000);
await mc(`return [...document.querySelectorAll('button')].find(e => /^sdex/i.test((e.innerText||'').trim()) && e.getBoundingClientRect().top < 60)`);
await sl(1500);
const dlg = await p.$('[data-testid="leave-discard"]'); if (dlg) { await dlg.click(); await sl(1200); }
await mc(`return [...document.querySelectorAll('nav[aria-label="Sections"] button')].find(e => /^templates/i.test((e.innerText||'').trim()))`);
await sl(1500);
await mc(`return [...document.querySelectorAll('div[role="button"]')].filter(e => e.getBoundingClientRect().width > 200)[1]`);
await sl(6000);
// select a part in frame 1 by clicking it, then find the node the app made draggable
const pick = await p.evaluate(() => {
  const f1 = document.querySelectorAll('[data-preview-body]')[0];
  const c = [...f1.querySelectorAll('[data-forge-id]')].filter(e => { const t=(e.innerText||'').trim(); const r=e.getBoundingClientRect(); return t.length>3 && t.length<40 && r.width>60 && r.height>12; });
  const src = c[c.length-1];
  src.scrollIntoView({ block: 'center' });
  const r = src.getBoundingClientRect();
  return { id: src.getAttribute('data-forge-id'), text: (src.innerText||'').trim().slice(0,30), x: r.left+r.width/2, y: r.top+r.height/2 };
});
await p.mouse.click(pick.x, pick.y); await sl(800);
const draggable = await p.evaluate(() => [...document.querySelectorAll('[draggable="true"][data-forge-id]')].map(e => ({ id: e.getAttribute('data-forge-id'), text: (e.innerText||'').trim().slice(0,25) })));
console.log('selected part', pick.text, 'draggable now:', JSON.stringify(draggable.slice(0,3)));
const tgt = await p.evaluate(() => {
  const f2 = document.querySelectorAll('[data-preview-body]')[1];
  const t = [...f2.querySelectorAll('[data-forge-id]')].filter(e => { const x=(e.innerText||'').trim(); const r=e.getBoundingClientRect(); return x.length>3 && x.length<40 && r.width>60 && r.height>12; })[0];
  t.scrollIntoView({ block: 'center' });
  const r = t.getBoundingClientRect();
  return { id: t.getAttribute('data-forge-id'), text: (t.innerText||'').trim().slice(0,25), x: r.left+r.width/2, y: r.top+r.height/2 };
});
console.log('target', JSON.stringify(tgt));
// native mouse drag from the app's own drag handle (SelectionBar "Drag to move")
const grab = await p.evaluate(() => {
  const g = document.querySelector('[data-testid="sb-grab"]');
  if (!g) return null;
  const r = g.getBoundingClientRect();
  return { x: r.left + r.width/2, y: r.top + r.height/2, draggable: g.getAttribute('draggable') };
});
console.log('grab handle', JSON.stringify(grab));
const from = grab ? { x: grab.x, y: grab.y } : { x: pick.x, y: pick.y };
await p.mouse.move(from.x, from.y);
await p.mouse.down();
await sl(120);
for (let i = 1; i <= 12; i++) { await p.mouse.move(from.x + (tgt.x - from.x) * i / 12, from.y + (tgt.y - from.y) * i / 12); await sl(60); }
await p.screenshot({ path: '/downloads/drag-1-inflight.png' });
await p.mouse.up();
await sl(1500);
const after = await p.evaluate(() => [...document.querySelectorAll('[data-preview-body]')].map(f => (f.innerText||'').replace(/\s+/g,' ').trim().slice(0,90)));
console.log('after native drag', JSON.stringify(after));
await p.screenshot({ path: '/downloads/drag-2-afterdrop.png' });
await b.close();
