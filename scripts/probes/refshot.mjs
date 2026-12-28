import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, 'http://localhost:3000'))) { console.log('no editor'); await b.close(); process.exit(1); }
await sl(3000);
await p.screenshot({ path: '/downloads/ref-before-1-canvas.png' });
const pt = await p.evaluate(() => { const el = [...document.querySelectorAll('[data-forge-id]')].find(e => e.getAttribute('data-forge-type') === 'Text' && (e.innerText||'').trim() === 'Claude' && e.getBoundingClientRect().width > 0); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; });
if (pt) { await p.mouse.click(pt.x, pt.y); await sl(1200); }
await p.screenshot({ path: '/downloads/ref-before-2-selected.png' });
console.log('SHOTS ok');
await b.close();
