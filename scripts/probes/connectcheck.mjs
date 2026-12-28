import pptr from 'puppeteer-core';
import fs from 'node:fs';
import { openEditor } from './open_editor.mjs';
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = 'http://127.0.0.1:3100';
const key = fs.readFileSync('/tmp/keys.txt', 'utf8').split('\n')[1].trim();
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1600, height: 900 });
const errs = [];
p.on('pageerror', (e) => errs.push(e.message.slice(0, 160)));
const text = (sel) => p.evaluate((s) => (document.querySelector(s)?.innerText || '').replace(/\n+/g, ' | ').slice(0, 400), sel);
const has = (sel) => p.evaluate((s) => Boolean(document.querySelector(s)), sel);
try {
  await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await sl(7000);
  if (await has('[data-testid="entry"]')) {
    await p.type('[data-testid="entry-name"]', 'Hassan');
    await p.keyboard.press('Enter');
    await sl(3000);
  }
  console.log('entered:', !(await has('[data-testid="entry"]')));
  await openEditor(p, BASE);
  console.log('editor:', await has('[data-testid="agent-toggle"]'));
  await p.evaluate(() => document.querySelector('[data-testid="agent-toggle"]')?.click());
  await sl(1500);
  console.log('connect panel:', await has('[data-testid="chat-connect"]'));
  console.log('panel words:', await text('[data-testid="chat-connect"]'));
  await p.screenshot({ path: '/downloads/connect-1.png' });
  await p.evaluate((k) => {
    const el = document.querySelector('[data-testid="chat-key"]');
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    set.call(el, k);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, key);
  await sl(400);
  await p.evaluate(() => document.querySelector('[data-testid="chat-key-save"]')?.click());
  await sl(9000);
  console.log('after save, panel present:', await has('[data-testid="chat-connect"]'));
  console.log('header:', await text('[data-testid="chat-header"]'));
  console.log('list:', await text('[data-testid="chat-list"]'));
  await p.screenshot({ path: '/downloads/connect-2.png' });
} catch (e) {
  console.log('FAILED', e.message.slice(0, 200));
}
console.log('errors:', JSON.stringify(errs.slice(0, 3)));
await b.close();
