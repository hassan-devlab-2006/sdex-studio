import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
await openEditor(p, 'http://localhost:3100');
await sl(2500);
const out = await p.evaluate(() => {
  const els = [...document.querySelectorAll('[data-forge-id]')];
  const rows = [];
  for (const e of els) {
    const cs = getComputedStyle(e);
    const dur = cs.transitionDuration;
    if (dur && !/^(0s|0s, )+$/.test(dur.replace(/, /g, ', '))) rows.push({ t: e.getAttribute('data-forge-type'), dur, prop: cs.transitionProperty });
  }
  return { total: els.length, animated: rows.slice(0, 8), animatedCount: rows.length };
});
console.log('DUR', JSON.stringify(out));
await b.close();
