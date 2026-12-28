import pptr from 'puppeteer-core';
import fs from 'node:fs';
import { openEditor } from './open_editor.mjs';
const sl = ms => new Promise(r => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080 });
if (!(await openEditor(p, 'http://localhost:3000'))) { console.log('no editor'); await b.close(); process.exit(1); }
await sl(2000);
const keys = await p.evaluate(() => Object.keys(localStorage));
const dump = await p.evaluate(() => { const out = {}; for (const k of Object.keys(localStorage)) { const v = localStorage.getItem(k) || ''; out[k] = v.length; } return out; });
console.log('keys', JSON.stringify(dump));
for (const k of keys) {
  const v = await p.evaluate((key) => localStorage.getItem(key), k);
  if (v && v.includes('"ast"')) { fs.writeFileSync('/tmp/ast.json', v); console.log('saved', k, v.length); break; }
}
await b.close();
