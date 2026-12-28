import puppeteer from 'puppeteer-core';import fs from 'fs';
const {id,key}=JSON.parse(fs.readFileSync('/tmp/vela.json','utf8'));
const views=process.argv.slice(2);
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const p=await b.newPage();await p.setViewport({width:1440,height:900});
for(const s of views){await p.goto(`https://sdex-studio.vercel.app/api/v1/projects/${id}/preview?key=${key}&screen=${s}`,{waitUntil:'networkidle2',timeout:60000});await new Promise(r=>setTimeout(r,700));await p.screenshot({path:`/downloads/vela-${s}.png`,fullPage:false});}
await b.close();
