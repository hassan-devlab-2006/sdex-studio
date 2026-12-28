import pptr from 'puppeteer-core';
const b=await pptr.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:1200,height:760});
await p.goto('https://sb-72f8p1qkqvy0.vercel.run',{waitUntil:'networkidle2'});
await p.screenshot({path:'/downloads/mcp-result.png'});
await p.goto('https://sb-2a3lrnly6bfi.vercel.run',{waitUntil:'networkidle2'});
await p.screenshot({path:'/downloads/ui-result.png'});
await b.close();
