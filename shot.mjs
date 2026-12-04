import puppeteer from 'puppeteer-core';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const p=await b.newPage();await p.setViewport({width:1280,height:900});
const B=process.env.SDEX_BASE||'https://sdex-studio.vercel.app',id=process.env.SDEX_PROJECT||'',key=process.env.SDEX_KEY||'';
if(!id||!key){console.error('set SDEX_PROJECT (p_...) and SDEX_KEY (sdex_sk_...) in the environment; never paste keys into source');process.exit(1)}
await p.goto(`${B}/api/v1/projects/${id}/preview?key=${key}`,{waitUntil:'networkidle2',timeout:60000});
console.log(p.url(), (await p.title()));await p.screenshot({path:'/downloads/api-composed.png'});await b.close();
