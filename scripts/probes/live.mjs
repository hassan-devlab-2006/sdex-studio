import puppeteer from 'puppeteer-core';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const p=await b.newPage();await p.setViewport({width:1440,height:900});
const r=await p.goto('https://sdex-studio.vercel.app',{waitUntil:'networkidle2',timeout:60000});console.log(r.status());await p.screenshot({path:'/downloads/live-home-now.png'});await b.close();
