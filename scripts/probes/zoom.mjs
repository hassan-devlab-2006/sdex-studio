import puppeteer from 'puppeteer-core';
const tag=process.argv[2];
const id=process.argv[3],key=process.argv[4];
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const p=await b.newPage();await p.setViewport({width:1280,height:900,deviceScaleFactor:2});
await p.goto(`https://sdex-studio.vercel.app/api/v1/projects/${id}/preview?key=${key}&screen=menu`,{waitUntil:'networkidle2',timeout:60000});await new Promise(r=>setTimeout(r,1000));
const src=await p.evaluate(()=>[...document.images].slice(0,3).map(i=>i.currentSrc+' '+i.naturalWidth+'x'+i.naturalHeight));console.log(src);
await p.screenshot({path:`/downloads/zoom-${tag}.png`,clip:{x:60,y:360,width:560,height:340}});await b.close();
