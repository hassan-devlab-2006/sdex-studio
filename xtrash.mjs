import {launch,sleep,clickText} from './lib.mjs';
const {b,p}=await launch(1440,900);const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());
await p.goto('https://sdex-studio.vercel.app',{waitUntil:'networkidle2'});await sleep(1000);
await clickText(p,'Start building');await sleep(800);await clickText(p,'Got it');await sleep(500);
// make a project from a template
await clickText(p,'Browse templates');await sleep(1500);
const mk=async(i)=>{const c=await p.$$('div[role=button]');await c[i].click();await sleep(2500)};
await mk(0);
await p.screenshot({path:'/downloads/tr0.png'});
// open Trash via rail
await p.click('[data-testid=rr-trash]');await sleep(500);
console.log('trash empty text:',(await p.$eval('[data-testid=trash-list]',e=>e.textContent)).slice(0,80));
// go home projects tab, long-press first project
await p.click('[data-testid=rr-home]');await sleep(300);await clickText(p,'Open home');await sleep(800);await clickText(p,'Yes, save');await sleep(1200);await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>/^Projects\s*\d+$/.test((x.textContent||'').trim()));b&&b.click()});await sleep(800);
const names=async()=>p.$$eval('[data-testid=proj-card]',els=>els.map(e=>e.innerText.split('\n').filter(Boolean).slice(0,2).join('|')));
await p.screenshot({path:'/downloads/tr1.png'});const before=await names();console.log('before',before);
await (await p.$('[data-testid=proj-check]')).click();await sleep(300);
await p.click('[data-testid=sel-delete]');await sleep(800);
const after=await names();console.log('after delete',after);
await p.click('[data-testid=rr-trash]');await sleep(700);
console.log('trash rows',(await p.$$('[data-testid=trash-restore]')).length,(await p.$eval('[data-testid=trash-list]',e=>e.innerText)).slice(0,100));
await p.screenshot({path:'/downloads/trash-open.png'});
await p.click('[data-testid=trash-restore]');await sleep(1000);
console.log('trash rows after restore',(await p.$$('[data-testid=trash-restore]')).length);
await p.reload({waitUntil:'networkidle2'});await sleep(1500);
await clickText(p,'Got it');
await p.click('[data-testid=rr-trash]');await sleep(500);
console.log('persist after reload: trash rows',(await p.$$('[data-testid=trash-restore]')).length);
// workspace
await p.click('[data-testid=rr-settings]');await sleep(500);
await p.click('[data-testid=ws-create]');await sleep(2500);
console.log('ws code',(await p.$eval('[data-testid=ws-code]',e=>e.value)).replace(/\..*/,'.<key hidden>'));

await b.close();console.log('errs',errs);
