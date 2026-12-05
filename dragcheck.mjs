import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
if (!(await openEditor(p, process.env.FORGE_URL || 'http://localhost:3100'))) { console.log('NOEDITOR'); await b.close(); process.exit(1); }
await sl(2500);
const order = () => p.evaluate(() => [...document.querySelectorAll('[data-forge-id]')].slice(0, 12).map(e => `${e.getAttribute('data-forge-type')}:${(e.innerText||'').trim().slice(0,10)}`));
const before = await order();
const pos = await p.evaluate(() => {
  const els = [...document.querySelectorAll('[data-forge-id]')];
  const find = (t, txt) => els.find(e => e.getAttribute('data-forge-type') === t && (e.innerText||'').trim() === txt && e.getBoundingClientRect().width > 0);
  const a = find('Text', 'Claude'), c = find('Text', 'New chat');
  if (!a || !c) return null;
  const ra = a.getBoundingClientRect(), rc = c.getBoundingClientRect();
  return { ax: ra.left + ra.width/2, ay: ra.top + ra.height/2, cx: rc.left + rc.width/2, cy: rc.top + rc.height/2 };
});
if (!pos) { console.log('NOBLOCKS'); await b.close(); process.exit(1); }
await p.mouse.move(pos.ax, pos.ay); await p.mouse.down(); await sl(150);
for (let i = 1; i <= 12; i++) { await p.mouse.move(pos.ax + (pos.cx - pos.ax) * i / 12, pos.ay + (pos.cy - pos.ay) * i / 12); await sl(45); }
await p.mouse.up(); await sl(900);
const after = await order();
const toast = await p.evaluate(() => document.body.innerText.match(/Swapped[^\n]{0,40}/)?.[0] ?? '');
console.log('BEFORE', JSON.stringify(before));
console.log('AFTER ', JSON.stringify(after));
console.log('TOAST ', toast);
console.log('CHANGED', JSON.stringify(before) !== JSON.stringify(after));
await b.close();
