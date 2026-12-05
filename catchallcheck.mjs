import pptr from 'puppeteer-core';
const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('response', (r) => { const u = r.url(); if (u.includes('/api/') && r.status() >= 400) errors.push(`${r.status()} ${u.replace(/^https?:\/\/[^/]+/, '')}`); });
await p.setViewport({ width: 1920, height: 1080 });
await p.goto('http://127.0.0.1:3100/', { waitUntil: 'domcontentloaded' });
await sl(7000);
const state = await p.evaluate(async () => {
  const res = await fetch('/api/v1/sync?session=' + encodeURIComponent((localStorage.getItem('forge-session') || 'c_unknown001')));
  return { status: res.status, body: (await res.text()).slice(0, 120), editor: Boolean(document.querySelector('[data-testid="import-project"]')) };
});
console.log(JSON.stringify({ ...state, errors: [...new Set(errors)].slice(0, 8) }, null, 1));
await b.close();
