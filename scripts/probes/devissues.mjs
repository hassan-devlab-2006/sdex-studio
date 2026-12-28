/** Prints what the dev build is complaining about, so the badge in the corner can be traced to a cause. */
import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
const msgs = [];
p.on('console', (m) => msgs.push(`${m.type()}: ${m.text()}`));
p.on('pageerror', (e) => msgs.push(`pageerror: ${String(e).slice(0, 400)}`));
await p.setViewport({ width: 1920, height: 1080 });
await openEditor(p, process.argv[2] || 'http://localhost:3100');
await sl(4000);
const portal = await p.evaluate(() => {
  const host = document.querySelector('nextjs-portal');
  const txt = host?.shadowRoot?.textContent ?? '';
  return txt.replace(/\s+/g, ' ').slice(0, 600);
});
console.log('PORTAL:', portal);
console.log('MSGS:');
msgs.filter((m) => m.startsWith('error') || m.startsWith('warning')).slice(0, 4).forEach((m) => console.log('=== ', m.slice(0, 3000)));
await b.close();
