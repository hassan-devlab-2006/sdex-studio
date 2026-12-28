import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
if (!(await openEditor(p, 'http://localhost:3100'))) { console.log('no editor'); await b.close(); process.exit(1); }
await sl(2500);
const pt = await p.evaluate(() => { const el = [...document.querySelectorAll('[data-forge-id]')].find(e => e.getAttribute('data-forge-type') === 'Text' && (e.innerText||'').trim() === 'Claude' && e.getBoundingClientRect().width > 0); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; });
if (!pt) { console.log('no block'); await b.close(); process.exit(1); }
await p.mouse.click(pt.x, pt.y); await sl(1000);
const ok = await p.evaluate(() => {
  const pane = [...document.querySelectorAll('[data-preview-body]')][0];
  const aside = document.querySelector('aside[aria-label="Properties"]');
  const left = document.querySelector('aside[aria-label="Project controls"]');
  window.__m = { preview: 0, panel: 0, left: 0, other: 0 };
  new MutationObserver((list) => {
    for (const m of list) {
      let el = m.target; if (el.nodeType === 3) el = el.parentElement; if (!el || !el.tagName) continue;
      const n = (m.type === 'childList' ? m.addedNodes.length + m.removedNodes.length : 1);
      if (pane && pane.contains(el)) window.__m.preview += n;
      else if (aside && aside.contains(el)) window.__m.panel += n;
      else if (left && left.contains(el)) window.__m.left += n;
      else window.__m.other += n;
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true });
  const input = document.querySelector('aside[aria-label="Properties"] input[aria-label="Text"]');
  if (!input) return false;
  input.focus();
  return true;
});
if (!ok) { console.log('no text field in panel'); await b.close(); process.exit(1); }
const before = await p.evaluate(() => ({ ...window.__m }));
for (let i = 0; i < 10; i++) { await p.keyboard.type('y'); await sl(90); }
await sl(500);
const after = await p.evaluate(() => ({ ...window.__m }));
console.log('DELTA', JSON.stringify({ preview: after.preview - before.preview, panel: after.panel - before.panel, left: after.left - before.left, other: after.other - before.other }));
await b.close();
