import fs from 'fs';
export const B='https://sdex-studio.vercel.app';
export const {id,key}=JSON.parse(fs.readFileSync('/tmp/vela.json','utf8'));
export const T=[];
export async function call(label,method,path,body){const t=performance.now();const r=await fetch(B+path,{method,headers:{'content-type':'application/json',authorization:'Bearer '+key},body:body?JSON.stringify(body):undefined});const txt=await r.text();T.push([label,r.status,Math.round(performance.now()-t),+(txt.length/1024).toFixed(1)]);try{return JSON.parse(txt)}catch{return txt}}
export const op=(l,o)=>call(l,'POST',`/api/v1/projects/${id}/ops`,o);
export const batch=(l,ops)=>op(l,{op:'apply_ops',ops});
export const outline=async()=>(await call('outline','GET',`/api/v1/projects/${id}?outline=1`)).outline;
export const kid=(n,name)=>n.children.find(c=>c.name===name);
export const dump=(n,d,max)=>{if(d>max)return;console.log(' '.repeat(d*2)+n.type+'|'+n.name+'|'+(n.text||'')+' ('+n.children.length+') '+n.id);n.children.forEach(x=>dump(x,d+1,max))};
