import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 1000 });
await p.goto('https://tessera-sample.vercel.app/', { waitUntil: 'networkidle2' });
console.log(await p.evaluate(() => JSON.stringify({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, bodyW: document.body.getBoundingClientRect().width, zoom: getComputedStyle(document.documentElement).zoom, mainW: document.querySelector('main')?.getBoundingClientRect().width })));
await b.close();
