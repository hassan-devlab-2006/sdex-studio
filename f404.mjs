import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
const bad = new Set();
p.on('response', (r) => { if (r.status() >= 400) bad.add(r.status() + ' ' + r.url()); });
await p.goto('https://tessera-sample.vercel.app/', { waitUntil: 'networkidle2', timeout: 60000 });
console.log([...bad].slice(0, 8).join('\n') || 'none');
await b.close();
