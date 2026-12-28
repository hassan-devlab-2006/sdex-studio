import pptr from 'puppeteer-core';
const tag = process.argv[2] || 'p';
const b = await pptr.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 950 });
const sl = (ms) => new Promise(r => setTimeout(r, ms));
await p.goto('http://localhost:3000/', { waitUntil: 'networkidle2' }); await sl(3000);
await p.evaluate(() => { const el = [...document.querySelectorAll('button')].find(e => /^start building$/i.test((e.innerText||'').trim())); if (el) el.click(); });
await sl(1200);
await p.evaluate(() => { const el = [...document.querySelectorAll('nav[aria-label="Sections"] button')].find(e => (e.innerText||'').trim().startsWith('Templates')); if (el) el.click(); });
await sl(3000);
await p.evaluate(() => { const el = document.querySelector('[data-testid="asset-item"]'); if (el) el.click(); });
await sl(5000);
await p.screenshot({ path: `/downloads/${tag}-editor-open.png` });
// click into the canvas to select a node
await p.mouse.click(700, 430); await sl(1500);
await p.screenshot({ path: `/downloads/${tag}-editor-select.png` });
await b.close();
