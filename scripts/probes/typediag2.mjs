import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
if (!(await openEditor(p, 'http://localhost:3100'))) { console.log('no editor'); await b.close(); process.exit(1); }
await sl(2500);
const pt = await p.evaluate(() => { const el = [...document.querySelectorAll('[data-forge-id]')].find(e => e.getAttribute('data-forge-type') === 'Text' && (e.innerText||'').trim() === 'Claude' && e.getBoundingClientRect().width > 0); const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; });
await p.mouse.click(pt.x, pt.y); await sl(900);
await p.evaluate(() => {
  const pane = [...document.querySelectorAll('[data-preview-body]')][0];
  const panel = [...document.querySelectorAll('div,section,aside')].filter(d => d.querySelector('[aria-label="Weight"]')).pop();
  window.__m = { preview: 0, panel: 0, other: 0, replacedNodes: 0 };
  const bump = (key, n) => { window.__m[key] += n; };
  new MutationObserver((list) => {
    for (const m of list) {
      const t = m.target;
      const inPreview = pane && pane.contains(t);
      const inPanel = panel && panel.contains(t);
      if (inPreview) { bump('preview', 1); if (m.type === 'childList') bump('replacedNodes', m.addedNodes.length + m.removedNodes.length); }
      else if (inPanel) bump('panel', 1);
      else bump('other', 1);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true });
});
const ta = await p.evaluate(() => { const t = [...document.querySelectorAll('textarea')].find(x => (x.value||'').trim().length > 0); if (t) { t.focus(); return true; } return false; });
const before = await p.evaluate(() => ({ ...window.__m }));
for (let i = 0; i < 10; i++) { await p.keyboard.type('y'); await sl(90); }
await sl(500);
const after = await p.evaluate(() => ({ ...window.__m }));
console.log('TA', ta, 'DELTA', JSON.stringify({ preview: after.preview - before.preview, panel: after.panel - before.panel, other: after.other - before.other, replacedNodes: after.replacedNodes - before.replacedNodes }));
await b.close();
