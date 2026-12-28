import fs from 'fs';
const B='https://sdex-studio.vercel.app';const T=[];
async function call(label,method,path,body,key){const t=performance.now();const r=await fetch(B+path,{method,headers:{'content-type':'application/json',...(key?{authorization:'Bearer '+key}:{})},body:body?JSON.stringify(body):undefined});const txt=await r.text();T.push([label,r.status,Math.round(performance.now()-t),+(txt.length/1024).toFixed(1)]);try{return JSON.parse(txt)}catch{return txt}}
const c=await call('create','POST','/api/v1/projects',{name:'Vela'});const {id,key}=c;
const op=(l,o)=>call(l,'POST',`/api/v1/projects/${id}/ops`,o,key);
const tl=await op('list_templates ai',{op:'list_templates',category:'ai'});
const I=n=>tl.find(t=>t.name.toLowerCase().startsWith(n)).id;
const r=await op('compose',{op:'compose',base:'ref_hermes_web',brand:'Vela',
 parts:[{templateId:'brand_deepseek',section:'7',as:'landing'},{templateId:'brand_deepseek',section:'21',as:'pricing-new'},{templateId:'brand_deepseek',section:'29',as:'login-new'},{templateId:'ref_claude_web_chat',section:'4',as:'chat'}]});
console.log(JSON.stringify(r).slice(0,600));
fs.writeFileSync('/tmp/vela.json',JSON.stringify({id,key}));
const o=await call('outline','GET',`/api/v1/projects/${id}?outline=1`,null,key);
const show=(n,d)=>{if(d>2)return;console.log(' '.repeat(d*2)+n.type+'|'+n.name+' ('+n.children.length+') '+n.id);n.children.forEach(x=>show(x,d+1))};show(o.outline,0);
console.log(JSON.stringify(T));
