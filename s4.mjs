import {launch,sleep,clickText,boot2} from './lib2.mjs';
const {b,p}=await launch(1440,900);
p.on('pageerror',e=>console.log('ERR',e.message));
await boot2(p);
await p.screenshot({path:'/downloads/c2.png'});
console.log(await p.$$eval('[data-testid=project-picker]',e=>e.length));
await b.close();
