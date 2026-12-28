import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0,160)));
if (!(await openEditor(p, 'http://localhost:3000'))) { console.log('no editor'); await b.close(); process.exit(1); }
await sl(2500);
const pt = await p.evaluate(() => { const el = [...document.querySelectorAll('[data-forge-id]')].find(e => e.getAttribute('data-forge-type') === 'Text' && (e.innerText||'').trim() === 'Claude' && e.getBoundingClientRect().width > 0); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; });
if (pt) { await p.mouse.click(pt.x, pt.y); await sl(1000); }
await p.screenshot({ path: '/downloads/panel-stage1.png' });
// open the Weight select to show the styled popover
const opened = await p.evaluate(() => { const t = document.querySelector('[aria-label="Weight"]'); if (!t) return false; t.click(); return true; });
await sl(700);
await p.screenshot({ path: '/downloads/panel-stage1-open.png' });
console.log('SELECT', opened, JSON.stringify(await p.evaluate(() => ({ options: [...document.querySelectorAll('[role="option"]')].map(e => e.textContent).slice(0,8), sliders: document.querySelectorAll('[role="slider"]').length }))));
console.log('ERR', JSON.stringify(errs.slice(0,2)));
await b.close();
