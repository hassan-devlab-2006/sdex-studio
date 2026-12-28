import {id, key} from './velalib.mjs';
const B='https://sdex-studio.vercel.app';
const f=await (await fetch(B+`/api/v1/projects/${id}`,{headers:{authorization:'Bearer '+key}})).json();
const ag=f.ast.children.find(s=>/agents/i.test(s.name));
let row=null;
const walk=n=>{if(n.id==='row_mx6ch1dw2glgtz')row=n;(n.children||[]).forEach(walk)};
walk(ag);
console.log(JSON.stringify(row,null,1).slice(0,2000));
