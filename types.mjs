import {launch,sleep,clickText,boot2} from '/home/sandbox/forge/lib2.mjs';
const {b,p}=await launch(1440,900);
await boot2(p);await sleep(500);await clickText(p,'Got it');
console.log(await p.evaluate(()=>[...new Set([...document.querySelectorAll('[data-forge-type]')].map(e=>e.getAttribute('data-forge-type')))]));
await b.close();
