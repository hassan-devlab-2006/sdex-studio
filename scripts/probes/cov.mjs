const B='https://sdex-studio.vercel.app';
const c=await (await fetch(B+'/api/v1/projects',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'x'})})).json();
const h={'content-type':'application/json',authorization:'Bearer '+c.key};
const op=async o=>(await fetch(B+`/api/v1/projects/${c.id}/ops`,{method:'POST',headers:h,body:JSON.stringify(o)})).json();
const all=await op({op:'list_templates'});console.log('uncategorised list',all.length);
const cats=[...new Set(all.map(t=>t.category))];console.log(cats.length,'cats in first 60');
const seen=new Map();for(const t of all)seen.set(t.id,t);
for(const k of cats){const l=await op({op:'list_templates',category:k});for(const t of l)seen.set(t.id,t)}
const ts=[...seen.values()];console.log('templates',ts.length);
let bad=[],stats={chrome:0,screen:0,section:0};
await Promise.all(ts.map(async t=>{const r=await op({op:'list_template_sections',templateId:t.id});if(!r.parts){bad.push(t.name+': error');return}const k=r.parts.reduce((a,x)=>(a[x.kind]=(a[x.kind]||0)+1,a),{});if(!(k.section>=2))bad.push(`${t.name} [${t.category}] ${JSON.stringify(k)}`);}));
console.log('thin (<2 sections):',bad.length);console.log(bad.slice(0,25).join('\n'));
