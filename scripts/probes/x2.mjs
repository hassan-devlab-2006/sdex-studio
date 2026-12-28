import {launch,sleep} from './lib.mjs';
const {b,p}=await launch(1440,900);
p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.goto('http://localhost:3201/');await sleep(1000);
const hrefs=await p.$$eval('a[href]',a=>a.map(x=>x.getAttribute('href')));
console.log(hrefs.join(' '));
await p.evaluate(()=>[...document.querySelectorAll('a')].find(a=>a.getAttribute('href')==='/images')?.click());await sleep(1000);
console.log(p.url());await p.screenshot({path:'/downloads/exp-nav.png'});
await b.close();
