import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
if (!(await openEditor(p, 'http://localhost:3000'))) { console.log('no editor'); await b.close(); process.exit(1); }
await sl(2500);
const pt = await p.evaluate(() => { const el = [...document.querySelectorAll('[data-forge-id]')].find(e => e.getAttribute('data-forge-type') === 'Text' && (el2 => (el2.innerText||'').trim() === 'Claude')(e) && e.getBoundingClientRect().width > 0); const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; });
await p.mouse.click(pt.x, pt.y); await sl(900);
await p.evaluate(() => {
  const pane = [...document.querySelectorAll('[data-preview-body]')][0];
  window.__a = {};
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type !== 'attributes') continue;
      let el = m.target; if (!el || !el.tagName) continue;
      if (pane && pane.contains(el)) continue;
      const lbl = el.getAttribute && (el.getAttribute('aria-label') || el.tagName.toLowerCase());
      const k = lbl + ' :: ' + m.attributeName;
      if (!window.__a[k]) window.__a[k] = { n: 0, sample: String(el.getAttribute(m.attributeName)).slice(0, 90) };
      window.__a[k].n++;
    }
  }).observe(document.body, { attributes: true, subtree: true, characterData: true, childList: true });
});
await p.evaluate(() => { const t = [...document.querySelectorAll('textarea')].find(x => (x.value||'').trim().length > 0); if (t) t.focus(); });
for (let i = 0; i < 3; i++) { await p.keyboard.type('y'); await sl(120); }
await sl(500);
const top = await p.evaluate(() => Object.entries(window.__a).sort((a, b) => b[1].n - a[1].n).slice(0, 10));
for (const [k, v] of top) console.log('ATTR', v.n, k.slice(0, 80), '|', v.sample);
await b.close();
