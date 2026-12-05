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
const frameText = () => p.evaluate(() => [...document.querySelectorAll('[data-preview-body]')].map(f => (f.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 120)));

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

// pick a part in frame 1 and a target in frame 2
const pick = await p.evaluate(() => {
  const frames = [...document.querySelectorAll('[data-preview-body]')];
  const f1 = frames[0], f2 = frames[1];
  const cands = [...f1.querySelectorAll('[data-forge-id]')].filter(e => { const t = (e.innerText||'').trim(); const r = e.getBoundingClientRect(); return t.length > 3 && t.length < 40 && r.width > 60 && r.height > 12; });
  const tgt = [...f2.querySelectorAll('[data-forge-id]')].filter(e => { const t = (e.innerText||'').trim(); const r = e.getBoundingClientRect(); return t.length > 3 && t.length < 40 && r.width > 60 && r.height > 12; })[0];
  const src = cands[cands.length - 1];
  if (!src || !tgt) return null;
  src.scrollIntoView({ block: 'center' });
  const r = src.getBoundingClientRect();
  return { srcId: src.getAttribute('data-forge-id'), srcText: (src.innerText||'').trim().slice(0,30), x: r.left + r.width/2, y: r.top + r.height/2, tgtId: tgt.getAttribute('data-forge-id'), tgtText: (tgt.innerText||'').trim().slice(0,30) };
});
console.log('pick', JSON.stringify(pick));
await p.mouse.click(pick.x, pick.y);
await sl(900);
console.log('selected', await p.evaluate(() => Boolean(document.querySelector('[data-testid="selection-bar"]'))));
console.log('frames before', JSON.stringify(await frameText()));

// real drag events, same DataTransfer carried through
const start = await p.evaluate((id) => {
  const el = document.querySelector(`[data-forge-id="${id}"]`);
  if (!el) return 'no source';
  window.__dt = new DataTransfer();
  el.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: window.__dt }));
  return { draggable: el.getAttribute('draggable'), mime: window.__dt.getData('application/x-forge-node') };
}, pick.srcId);
console.log('dragstart', JSON.stringify(start));
await sl(600);
const over = await p.evaluate((id) => {
  const el = document.querySelector(`[data-forge-id="${id}"]`);
  if (!el) return 'no target';
  el.scrollIntoView({ block: 'center' });
  const r = el.getBoundingClientRect();
  el.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: window.__dt, clientX: r.left + r.width/2, clientY: r.top + r.height/2 }));
  return (document.querySelector('[data-preview-body]') ? 'over sent' : 'x');
}, pick.tgtId);
console.log('dragover', over);
await sl(900);
await p.screenshot({ path: '/downloads/drag-1-inflight.png' });
const drop = await p.evaluate((id) => {
  const el = document.querySelector(`[data-forge-id="${id}"]`);
  if (!el) return 'no target';
  const r = el.getBoundingClientRect();
  el.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: window.__dt, clientX: r.left + r.width/2, clientY: r.top + r.height/2 }));
  return 'dropped';
}, pick.tgtId);
console.log('drop', drop);
await sl(1500);
await p.screenshot({ path: '/downloads/drag-2-afterdrop.png' });
console.log('frames after', JSON.stringify(await frameText()));
console.log('toast', await p.evaluate(() => [...document.querySelectorAll('[role="status"], [data-testid="toast"], li')].map(e => (e.innerText||'').replace(/\s+/g,' ').trim()).filter(Boolean).slice(0,4)));

// save and reload to prove it persisted
await mc(`return [...document.querySelectorAll('button')].find(e => /^save changes$/i.test((e.innerText||'').trim()))`);
await sl(2500);
await p.reload({ waitUntil: 'networkidle2' });
await sl(4000);
await p.screenshot({ path: '/downloads/drag-3-afterreload.png' });
console.log('frames after reload', JSON.stringify(await frameText()));
console.log('ERR', JSON.stringify(errs.slice(0, 4)));
await b.close();
