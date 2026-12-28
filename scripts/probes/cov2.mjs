import fs from 'fs';
const B='https://sdex-studio.vercel.app';
const meta=JSON.parse(fs.readFileSync('src/lib/ast/templates/catalog-meta.gen.ts','utf8').replace(/^[\s\S]*?CATALOG_META: CatalogMeta\[\] = /,'').replace(/;\s*$/,''));
const c=await (await fetch(B+'/api/v1/projects',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'x'})})).json();
const h={'content-type':'application/json',authorization:'Bearer '+c.key};
const op=async o=>(await fetch(B+`/api/v1/projects/${c.id}/ops`,{method:'POST',headers:h,body:JSON.stringify(o)})).json();
const bad=[];const kinds={};let n=0;
for(let i=0;i<meta.length;i+=12)await Promise.all(meta.slice(i,i+12).map(async t=>{const r=await op({op:'list_template_sections',templateId:t.id});n++;if(!r.parts){bad.push(t.id+' error '+JSON.stringify(r).slice(0,80));return}const k=r.parts.reduce((a,x)=>(a[x.kind]=(a[x.kind]||0)+1,a),{});const sec=k.section||0,scr=k.screen||0;const key=sec>=2?'ok':scr>=2?'screens-only':'thin';kinds[key]=(kinds[key]||0)+1;if(key!=='ok')bad.push(`${t.id} [${t.category}/${t.archetype}] ${JSON.stringify(k)}`)}));
console.log(n,JSON.stringify(kinds));console.log(bad.slice(0,40).join('\n'));
