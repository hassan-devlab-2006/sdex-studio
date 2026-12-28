import pptr from 'puppeteer-core';
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
const log = [];
p.on('console', (m) => log.push(m.type() + ': ' + m.text().slice(0, 160)));
p.on('pageerror', (e) => log.push('pageerror: ' + e.message.slice(0, 200)));
p.on('requestfailed', (r) => log.push('failed: ' + r.url().slice(-40) + ' ' + (r.failure()?.errorText || '')));
await p.goto('http://127.0.0.1:3100/', { waitUntil: 'domcontentloaded' });
await sl(12000);
let html = '';
try { html = await p.evaluate(() => document.body.innerHTML.replace(/\s+/g, ' ').slice(0, 400)); } catch (e) { html = 'eval failed'; }
console.log(JSON.stringify({ html, log: log.slice(0, 10) }, null, 1));
await b.close();
