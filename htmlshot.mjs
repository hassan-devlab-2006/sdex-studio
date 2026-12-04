import puppeteer from 'puppeteer-core';
const [,, file, out, w='1280'] = process.argv;
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: +w, height: 800 });
await p.goto(file.startsWith('http')?file:'file://'+file,{waitUntil:'load'}); await new Promise(r=>setTimeout(r,500));
await p.screenshot({path:out,fullPage:true});
console.log(out, await p.evaluate(()=>document.documentElement.scrollHeight));
await b.close();
