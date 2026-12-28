import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, 'http://localhost:3100'))) { console.log('no editor'); await b.close(); process.exit(1); }
await sl(3000);
const pick = async (name) => p.evaluate((n) => {
  const el = [...document.querySelectorAll('[data-forge-id]')].find(e => e.getAttribute('data-forge-type') === 'Text' && (e.innerText || '').trim() === n && e.getBoundingClientRect().width > 0);
  if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}, name);
const claude = await pick('Claude');
if (!claude) { console.log('no Claude block'); await b.close(); process.exit(1); }
await p.mouse.click(claude.x, claude.y); await sl(1200);
await p.screenshot({ path: '/downloads/panel-spec-single.png' });
console.log('shot single');
// second block: shift-click another text block
const other = await p.evaluate(() => {
  const els = [...document.querySelectorAll('[data-forge-id]')].filter(e => e.getAttribute('data-forge-type') === 'Text' && e.getBoundingClientRect().width > 0);
  const el = els.find(e => (e.innerText || '').trim() === 'New chat') || els[1];
  if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, text: (el.innerText||'').trim() };
});
if (other) {
  await p.keyboard.down('Shift'); await p.mouse.click(other.x, other.y); await p.keyboard.up('Shift'); await sl(1000);
  await p.screenshot({ path: '/downloads/panel-spec-multi.png' });
  console.log('shot multi over', other.text);
}
await b.close();
