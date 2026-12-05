import pptr from 'puppeteer-core';
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 950 });
const sl = (ms) => new Promise(r => setTimeout(r, ms));
await p.goto('http://localhost:3000/', { waitUntil: 'networkidle2' }); await sl(3500);
await p.evaluate(() => { const el = [...document.querySelectorAll('button')].find(e => /^start building$/i.test((e.innerText||'').trim())); if (el) el.click(); });
await sl(2000);
await p.screenshot({ path: '/downloads/pass4-home-empty.png' });
await b.close();
