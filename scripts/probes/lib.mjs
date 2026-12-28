import puppeteer from 'puppeteer-core';
export const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function launch(w=1440,h=900){const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',args:['--no-sandbox','--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});const p=await b.newPage();await p.setViewport({width:w,height:h});return {b,p}}
export async function clickText(p,t,sel='button'){const bs=await p.$$(sel);for(const x of bs){const s=await x.evaluate(e=>e.textContent||'');if(s.includes(t)){await x.click();return true}}return false}
export async function boot(p){
  await p.goto('http://localhost:3100',{waitUntil:'networkidle2'});await sleep(800);
  await clickText(p,'Start building');await sleep(800);await clickText(p,'Got it');await sleep(300);
  await clickText(p,'Browse templates');await sleep(1500);
  // click first template card
  const cards=await p.$$('main button, [data-testid^=tpl], section button');
  for(const c of cards){const t=(await c.evaluate(e=>e.textContent||''));if(/SaaS|Dashboard|Landing|Shop|Store/i.test(t)&&t.length<200){await c.click();break}}
  await sleep(2500);
}
