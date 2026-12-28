import pptr from 'puppeteer-core';
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
const log = [];
p.on('console', (m) => log.push('console ' + m.type() + ': ' + m.text().slice(0, 200)));
p.on('pageerror', (e) => log.push('pageerror: ' + e.message.slice(0, 300)));
p.on('framenavigated', (f) => log.push('nav: ' + f.url().slice(0, 80)));
await p.goto('http://127.0.0.1:3100/', { waitUntil: 'domcontentloaded' });
await sl(9000);
let body = '';
try { body = await p.evaluate(() => document.body.innerText.replace(/\n+/g, ' | ').slice(0, 300)); } catch (e) { body = 'eval failed: ' + e.message.slice(0, 60); }
console.log(JSON.stringify({ body, log: log.slice(0, 12) }, null, 1));
await b.close();
