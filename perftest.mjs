import puppeteer from 'puppeteer-core';
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 1000 });
const reqs=[];
p.on('response', async (r)=>{ try{ const ct=r.headers()['content-type']||''; if(/javascript|css|font|image/.test(ct)){ const buf=await r.buffer().catch(()=>null); reqs.push({url:r.url().replace('http://localhost:3100',''),bytes:buf?buf.length:0,ct:ct.split(';')[0]}); } }catch{} });
// 1. cold home load
let t0=Date.now();
await p.goto('http://localhost:3100', { waitUntil: 'load', timeout: 60000 });
const homeMs=Date.now()-t0;
const nav=await p.evaluate(()=>{ const n=performance.getEntriesByType('navigation')[0]; const lcp=performance.getEntriesByType('largest-contentful-paint'); return {ttfb:Math.round(n.responseStart), dcl:Math.round(n.domContentLoadedEventEnd), load:Math.round(n.loadEventEnd), lcp:lcp.length?Math.round(lcp[lcp.length-1].startTime):null}; });
await sl(1500);
// 2. open editor (Start building -> templates -> Eurostar -> Start from this)
t0=Date.now();
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/start building/i.test(e.textContent||'')); if(t) t.click(); });
await sl(300);
await p.evaluate(() => { const t=[...document.querySelectorAll('button,[role=button]')].find(e=>/^templates/i.test((e.textContent||'').trim())); if(t) t.click(); });
const templatesMs=Date.now()-t0;
await sl(1200);
const handles = await p.$$('input');
for (const h of handles) { const ph = await h.evaluate(e=>e.placeholder||''); const vis = await h.evaluate(e=>!!e.offsetParent); if (vis && ph.startsWith('Search')) { await h.type('Eurostar'); break; } }
await sl(1000);
t0=Date.now();
await p.evaluate(() => { const c=[...document.querySelectorAll('[role=button]')].find(e=>/Start from this/.test(e.textContent||'')); if(c) c.click(); });
await p.waitForSelector('.forge-canvas-root', {timeout:20000});
const editorOpenMs=Date.now()-t0;
await sl(1500);
// 3. Try toggle
t0=Date.now();
const tryBtn = await p.$('[data-testid="try-toggle"]');
if (tryBtn) await tryBtn.click();
const tryMs=Date.now()-t0;
await sl(400);
// 4. Preview open
t0=Date.now();
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/^preview$/i.test((e.textContent||'').trim())); if(t) t.click(); });
await p.waitForFunction(()=>[...document.querySelectorAll('button')].some(e=>/close preview/i.test(e.textContent||'')),{timeout:15000});
const previewMs=Date.now()-t0;
await sl(1200);
await p.keyboard.press('Escape'); await sl(400);
// 5. Export: open dialog, measure generate time
t0=Date.now();
await p.evaluate(() => { const t=[...document.querySelectorAll('button')].find(e=>/^export$/i.test((e.textContent||'').trim())); if(t) t.click(); });
await p.waitForFunction(()=>[...document.querySelectorAll('button')].some(e=>/zip|download/i.test(e.textContent||'') && e.offsetParent),{timeout:15000});
const exportOpenMs=Date.now()-t0;
const exportInfo=await p.evaluate(async ()=>{
  const btns=[...document.querySelectorAll('button')].filter(e=>/download|export project|zip/i.test(e.textContent||'') && e.offsetParent);
  if(!btns.length) return {ms:null, note:'no export button found'};
  const t0=performance.now();
  btns[0].click();
  await new Promise(r=>setTimeout(r,50));
  return {clicked:true};
});
await sl(2500);
const totalBytes=reqs.reduce((a,r)=>a+r.bytes,0);
const big=reqs.sort((a,b)=>b.bytes-a.bytes).slice(0,12);
console.log(JSON.stringify({homeMs, nav, templatesMs, editorOpenMs, tryMs, previewMs, exportOpenMs, totalKB:Math.round(totalBytes/1024), big},null,1));
await b.close();
