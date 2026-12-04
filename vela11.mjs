import {batch, id, key, T} from './velalib.mjs';
const B='https://sdex-studio.vercel.app';
const f=await (await fetch(B+`/api/v1/projects/${id}`,{headers:{authorization:'Bearer '+key}})).json();
const ops=[];
for(const s of f.ast.children){
  if(!/landing|pricing/.test(s.name)) ops.push({op:'patch_node',nodeId:s.id,style:{minHeight:'100vh',background:'#0F1117'}});
}
const rows=[];
const walk=n=>{if(n.style&&n.style.background==='#4D6BFE'&&(n.type==='Row'||n.type==='Stack'))rows.push(n);(n.children||[]).forEach(walk)};
f.ast.children.forEach(walk);
console.log('accent rows:',rows.map(r=>r.type+'/'+r.name).join(', '));
for(const r of rows) ops.push({op:'patch_node',nodeId:r.id,style:{background:'#4D6BFE24'}});
const res=await batch('fix',ops);
console.log('applied',res.applied,'failed',res.failed);
console.log(T);
