import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
if (!(await openEditor(p, 'http://localhost:3100'))) { console.log('no editor'); await b.close(); process.exit(1); }
await sl(2500);
const pt = await p.evaluate(() => { const el = [...document.querySelectorAll('[data-forge-id]')].find(e => e.getAttribute('data-forge-type') === 'Text' && (e.innerText||'').trim() === 'Claude' && e.getBoundingClientRect().width > 0); const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; });
await p.mouse.click(pt.x, pt.y); await sl(900);
const info = await p.evaluate(() => {
  const pane = [...document.querySelectorAll('[data-preview-body]')][0];
  const weight = document.querySelector('[aria-label="Weight"]');
  const panel = weight ? weight.closest('[data-panel], aside, [role="complementary"]') || weight.parentElement.parentElement.parentElement : null;
  window.__t = {};
  const describe = (el) => {
    const parts = [el.tagName.toLowerCase()];
    if (el.id) parts.push('#' + el.id);
    const cls = (el.className && typeof el.className === 'string') ? el.className.split(/\s+/).slice(0, 3).join('.') : '';
    if (cls) parts.push('.' + cls);
    const dt = el.getAttribute && (el.getAttribute('data-testid') || el.getAttribute('data-forge-type') || el.getAttribute('data-forge-id'));
    if (dt) parts.push('[' + dt + ']');
    return parts.join('');
  };
  new MutationObserver((list) => {
    for (const m of list) {
      let el = m.target;
      if (el.nodeType === 3) el = el.parentElement;
      if (!el || !el.tagName) continue;
      const inPreview = pane && pane.contains(el);
      const inPanel = panel && panel.contains(el);
      const key = (inPreview ? 'PREVIEW ' : inPanel ? 'PANEL ' : 'OTHER ') + describe(el);
      window.__t[key] = (window.__t[key] || 0) + 1;
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true });
  return { hasPane: !!pane, hasPanel: !!panel, panelTag: panel ? describe(panel) : null, panelFound: !!weight };
});
await p.evaluate(() => { const t = [...document.querySelectorAll('textarea')].find(x => (x.value||'').trim().length > 0); if (t) t.focus(); });
for (let i = 0; i < 6; i++) { await p.keyboard.type('y'); await sl(100); }
await sl(600);
const top = await p.evaluate(() => Object.entries(window.__t).sort((a, b) => b[1] - a[1]).slice(0, 12));
console.log('INFO', JSON.stringify(info));
for (const [k, v] of top) console.log('TOP', v, k.slice(0, 160));
await b.close();
