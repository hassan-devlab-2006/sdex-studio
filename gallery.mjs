import puppeteer from 'puppeteer-core';
const B='https://sdex-studio.vercel.app';
const ids=process.argv.slice(2);
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});const pg=await b.newPage();await pg.setViewport({width:1280,height:800});
for(const t of ids){
const c=await (await fetch(B+'/api/v1/projects',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'x'})})).json();
const h={'content-type':'application/json',authorization:'Bearer '+c.key};
await fetch(B+`/api/v1/projects/${c.id}/ops`,{method:'POST',headers:h,body:JSON.stringify({op:'use_template',templateId:t})});
await pg.goto(`${B}/api/v1/projects/${c.id}/preview?key=${c.key}`,{waitUntil:'networkidle2',timeout:60000});await new Promise(r=>setTimeout(r,500));
await pg.screenshot({path:`/tmp/g-${t}.png`});console.log(t)}
await b.close();
