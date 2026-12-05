import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1100, height: 700 });
await p.goto('https://sdex-studio.vercel.app/api/v1/capabilities'); 
await p.evaluate(()=>{const j=JSON.parse(document.body.innerText);const rows=[['note',j.note],...j.capabilities.map(c=>[c.id+' ['+c.status+']',c.summary])];document.body.innerHTML='<div style="font:15px/1.5 system-ui;padding:20px;background:#fff;color:#111">'+rows.map(r=>'<p><b>'+r[0]+'</b><br>'+r[1]+'</p>').join('')+'</div>';});
await p.screenshot({path:'/downloads/l-caps.png',fullPage:true}); await b.close();
