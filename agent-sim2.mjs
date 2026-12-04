const B='https://sdex-studio.vercel.app';let key,id;const T=[];
async function call(label,method,path,body){const t=performance.now();const r=await fetch(B+path,{method,headers:{'content-type':'application/json',...(key?{authorization:'Bearer '+key}:{})},body:body?JSON.stringify(body):undefined});const txt=await r.text();T.push({label,status:r.status,ms:Math.round(performance.now()-t),kb:+(txt.length/1024).toFixed(1)});try{return JSON.parse(txt)}catch{return txt}}
const t0=performance.now();
const c=await call('create project','POST','/api/v1/projects',{name:'Cairo Grill House'});key=c.key;id=c.id;
const op=(l,o)=>call(l,'POST',`/api/v1/projects/${id}/ops`,o);
const tl=await op('list_templates',{op:'list_templates',category:'restaurants'});
const list=Array.isArray(tl)?tl:tl.templates;const a=list.find(t=>/dahan/i.test(t.name)),b=list.find(t=>/barbeque/i.test(t.name));
const secs=await op('list_template_sections',{op:'list_template_sections',templateId:b.id});
console.log(secs.sections.map(s=>s.name).join('|'),'||',secs.screens.map(s=>s.name).join('|'));
const r=await op('compose (one call)',{op:'compose',base:a.id,parts:secs.sections.slice(1,4).map(s=>({templateId:b.id,section:s.name})),replace:[{find:'Barbeque Nation',replace:'Cairo Grill House'},{find:'El Dahan',replace:'Cairo Grill House'}]});
const ex=await call('export','GET',`/api/v1/projects/${id}/export`);
console.log(JSON.stringify({total_ms:Math.round(performance.now()-t0),T,compose:r,files:ex.files?.length,id,key}));
