const B=process.argv[2]||'https://sdex-studio.vercel.app';
const T=[]; let key,id;
async function call(label,method,path,body){const t=performance.now();const r=await fetch(B+path,{method,headers:{'content-type':'application/json',...(key?{authorization:'Bearer '+key}:{})},body:body?JSON.stringify(body):undefined});const txt=await r.text();const ms=Math.round(performance.now()-t);T.push({label,status:r.status,ms,kb:+(txt.length/1024).toFixed(1)});let j;try{j=JSON.parse(txt)}catch{j=txt}return j}
const op=(label,o)=>call(label,'POST',`/api/v1/projects/${id}/ops`,o);
const t0=performance.now();
const c=await call('create project','POST','/api/v1/projects',{name:'Cairo Grill House'}); key=c.key; id=c.id;
const tl=await op('list_templates restaurants',{op:'list_templates',category:'restaurants'});
const first=(Array.isArray(tl)?tl:tl.templates||[]);
const a=first.find(t=>/dahan/i.test(t.name))||first[0], b=first.find(t=>/barbeque/i.test(t.name))||first[1];
await op('use_template base',{op:'use_template',templateId:a.id});
const secs=await op('list_template_sections donor',{op:'list_template_sections',templateId:b.id});
const names=(secs.sections||[]).map(s=>s.name);
for(const n of names.slice(0,3)) await op('add_template_section '+n.slice(0,20),{op:'add_template_section',templateId:b.id,section:n});
const tx=await op('list_texts',{op:'list_texts'});
await op('replace_text brand',{op:'replace_text',find:'Barbeque Nation',replace:'Cairo Grill House'});
const ex=await call('export','GET',`/api/v1/projects/${id}/export`);
const total=Math.round(performance.now()-t0);
console.log(JSON.stringify({total_ms:total,calls:T.length,steps:T,files:(ex.files||[]).length,donor:b.name,base:a.name},null,0));
