import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const tag = process.argv[2] || 'proof';
const BASE = process.argv[3] || 'http://localhost:3000';
const sl = (ms) => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080 });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
const opened = await openEditor(p, BASE);
console.log('editor visible', opened);
if (!opened) { await b.close(); process.exit(1); }
await sl(3000);
console.log('hit', JSON.stringify(await p.evaluate(() => {
  const panes = [...document.querySelectorAll('[data-preview-body]')].filter(pn => pn.querySelector('[data-forge-id]'));
  return panes.map((pn, i) => {
    const r = pn.getBoundingClientRect();
    const x = r.left + r.width * 0.6, y = r.top + r.height / 2;
    const hit = document.elementFromPoint(x, y);
    const host = hit ? hit.closest('[data-forge-id]') : null;
    return { i, rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], hitTag: hit?.tagName ?? null, hostType: host?.getAttribute('data-forge-type') ?? null, hostId: host?.getAttribute('data-forge-id') ?? null };
  });
})));
await p.screenshot({ path: `/downloads/${tag}-0-open.png` });
await b.close();
