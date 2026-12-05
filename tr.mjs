import pptr from 'puppeteer-core';
import { openEditor } from '/home/sandbox/forge/open_editor.mjs';
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
await openEditor(p, 'http://localhost:3100');
await sl(2500);
const out = await p.evaluate(() => {
  const els = [...document.querySelectorAll('[data-forge-id]')];
  const withTrans = els.map((e) => ({ t: e.getAttribute('data-forge-type'), tr: getComputedStyle(e).transition })).filter((x) => x.tr && x.tr !== 'all 0s ease 0s' && !/^all 0s/.test(x.tr));
  const zoomed = [...document.querySelectorAll('.forge-canvas-root')].map((e) => getComputedStyle(e).zoom);
  return { count: els.length, withTrans: withTrans.slice(0, 6), zoomed };
});
console.log('TRANS', JSON.stringify(out));
await b.close();
