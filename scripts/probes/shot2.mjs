import puppeteer from 'puppeteer-core';
const B=process.env.SDEX_BASE||'https://sdex-studio.vercel.app',id=process.env.SDEX_PROJECT||'',key=process.env.SDEX_KEY||'';
if(!id||!key){console.error('set SDEX_PROJECT (p_...) and SDEX_KEY (sdex_sk_...) in the environment; never paste keys into source');process.exit(1)}
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const p=await b.newPage();await p.setViewport({width:1280,height:900});
for(const s of ['home','menu','reserve','about','locations']){await p.goto(`https://sdex-studio.vercel.app/api/v1/projects/${id}/preview?key=${key}&screen=${s}`,{waitUntil:'networkidle2',timeout:60000});await new Promise(r=>setTimeout(r,800));await p.screenshot({path:`/downloads/nile-${s}.png`});}
await b.close();
