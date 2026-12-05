import pptr from 'puppeteer-core';
const tag = process.argv[2] || 'proof';
const BASE = process.argv[3] || 'http://localhost:3000';
const sl = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080 });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
const mc = async (src) => {
  const box = await p.evaluate((s) => { const el = new Function(s)(); if (!el) return null; el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, src);
  if (!box) return null; await p.mouse.click(box.x, box.y); return box;
};
await p.goto(BASE + '/', { waitUntil: 'networkidle2' });
await sl(4000);
await mc(`return [...document.querySelectorAll('button')].find(e => /^start building$/i.test((e.innerText||'').trim()))`);
await sl(8000);
const order = () => p.evaluate(() => [...document.querySelectorAll('[data-preview-body] [data-forge-type]')].filter(e => e.getBoundingClientRect().height > 6).map(e => `${e.getAttribute('data-forge-type')}:${(e.innerText||'').replace(/\s+/g,' ').trim().slice(0,12)}`).slice(0, 18));
const geo = await p.evaluate(() => {
  const panes = [...document.querySelectorAll('[data-preview-body]')].filter((pn) => pn.querySelector('[data-forge-id]'));
  const usablePane = (pn) => { const r = pn.getBoundingClientRect(); if (r.width < 400) return false; const hit = document.elementFromPoint(r.left + r.width * 0.6, r.top + r.height / 2); return Boolean(hit && pn.contains(hit)); };
  const pane = panes.find(usablePane) || panes[0];
  const pr = pane.getBoundingClientRect();
  const ok = (el) => { const r = el.getBoundingClientRect(); if (r.height < 10 || r.width < 10) return null; if (r.left < pr.left + 250) return null; if (r.right > pr.right - 10) return null; const x = r.left + r.width/2, y = r.top + r.height/2; const hit = document.elementFromPoint(x, y); const host = hit ? hit.closest('[data-forge-id]') : null; return host === el ? { x, y, top: r.top, h: r.height } : null; };
  const all = [...pane.querySelectorAll('[data-forge-id]')];
  const cands = all.filter(e => ['Button','Badge','Text','Heading'].includes(e.getAttribute('data-forge-type')));
  let src = null, sb = null;
  for (const c of cands) { const box = ok(c); if (box) { src = c; sb = box; break; } }
  let dst = null, db = null;
  for (const d of all) { if (d === src) continue; const t = d.getAttribute('data-forge-type'); if (!['Heading','Text','Row','Stack','Card'].includes(t)) continue; const box = ok(d); if (box && sb && Math.abs(box.y - sb.y) > 30) { dst = d; db = box; break; } }
  if (!src || !dst) return { fail: true, cands: cands.length };
  src.click();
  return { from: { x: sb.x, y: sb.y }, to: { x: db.x, y: db.top + 3 }, src: src.getAttribute('data-forge-type') + ':' + (src.innerText||'').slice(0,14), dst: dst.getAttribute('data-forge-type') + ':' + (dst.innerText||'').slice(0,14) };
});
await sl(900);
console.log('geo', JSON.stringify(geo), 'selected', await p.evaluate(() => document.querySelectorAll('[data-selected="true"]').length));
console.log('before', JSON.stringify(await order()));
await p.screenshot({ path: `/downloads/${tag}-1-before.png` });
if (geo && !geo.fail) {
  await p.mouse.move(geo.from.x, geo.from.y);
  await p.mouse.down();
  await sl(120);
  for (let i = 1; i <= 20; i++) { await p.mouse.move(geo.from.x + (geo.to.x - geo.from.x) * i / 20, geo.from.y + (geo.to.y - geo.from.y) * i / 20); await sl(40); }
  await sl(500);
  console.log('dbg', JSON.stringify(await p.evaluate(() => window.__forgeDnd || null)), 'hint', await p.evaluate(() => document.querySelector('[data-drop]')?.getAttribute('data-drop') || 'none'));
  await p.screenshot({ path: `/downloads/${tag}-2-mid.png` });
  await p.mouse.up();
  await sl(1600);
  console.log('after', JSON.stringify(await order()));
  await p.screenshot({ path: `/downloads/${tag}-3-after.png` });
}
console.log('ERR', JSON.stringify(errs.slice(0,3)));
await b.close();
