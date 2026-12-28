import {op, id, key} from './velalib.mjs';
const B='https://sdex-studio.vercel.app';
// test: patch agents screen root style
const r=await op('test',{op:'patch_node',nodeId:'box_mx6ch1dw123jr',style:{minHeight:'100vh',background:'#0F1117'}});
console.log(JSON.stringify(r).slice(0,300));
const f=await (await fetch(B+`/api/v1/projects/${id}`,{headers:{authorization:'Bearer '+key}})).json();
const ag=f.ast.children.find(s=>/agents/i.test(s.name));
console.log('now:',JSON.stringify(ag.style));
