import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
if (!(await openEditor(p, 'http://localhost:3000'))) { console.log('no editor'); await b.close(); process.exit(1); }
await sl(2500);
const pt = await p.evaluate(() => { const el = [...document.querySelectorAll('[data-forge-id]')].find(e => e.getAttribute('data-forge-type') === 'Text' && (e.innerText||'').trim() === 'Claude' && e.getBoundingClientRect().width > 0); const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; });
await p.mouse.click(pt.x, pt.y); await sl(900);
await p.evaluate(() => {
  const pane = [...document.querySelectorAll('[data-preview-body]')][0];
  window.__hits = {};
  const chain = (el) => { const out = []; let n = el; for (let i = 0; i < 6 && n && n.tagName; i++) { const dt = n.getAttribute && (n.getAttribute('data-testid') || n.getAttribute('aria-label') || n.getAttribute('role')); out.push(n.tagName.toLowerCase() + (dt ? '[' + dt + ']' : '')); n = n.parentElement; } return out.join('<'); };
  new MutationObserver((list) => {
    for (const m of list) {
      let el = m.target; if (el.nodeType === 3) el = el.parentElement; if (!el || !el.tagName) continue;
      if (pane && pane.contains(el)) continue;
      const k = chain(el); window.__hits[k] = (window.__hits[k] || 0) + 1;
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true });
});
await p.evaluate(() => { const t = [...document.querySelectorAll('textarea')].find(x => (x.value||'').trim().length > 0); if (t) t.focus(); });
for (let i = 0; i < 3; i++) { await p.keyboard.type('y'); await sl(120); }
await sl(500);
const top = await p.evaluate(() => Object.entries(window.__hits).sort((a, b) => b[1] - a[1]).slice(0, 8));
for (const [k, v] of top) console.log('CHAIN', v, k.slice(0, 230));
await b.close();
