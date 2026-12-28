import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1000 });
await p.goto('http://localhost:3100', { waitUntil: 'load', timeout: 60000 });
const t = await p.evaluate(() => {
  const n = performance.getEntriesByType('navigation')[0];
  return { ttfb: Math.round(n.responseStart), dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd) };
});
await new Promise(r=>setTimeout(r,3000));
const fonts = await p.evaluate(() => [...document.head.querySelectorAll('[data-forge-font]')].length);
console.log(JSON.stringify({...t, fontLinksAfter3s: fonts}));
await b.close();
