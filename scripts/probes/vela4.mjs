import {outline,kid,dump} from './velalib.mjs';
const o=await outline();
for(const n of ['landing screen','pricing screen','login screen']){const s=o.children.find(c=>c.name===n);console.log('=====',n);dump(s,0,n==='landing screen'?5:4)}
