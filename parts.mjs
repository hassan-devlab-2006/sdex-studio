const B='https://sdex-studio.vercel.app';
const c=await (await fetch(B+'/api/v1/projects',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'x'})})).json();
const h={'content-type':'application/json',authorization:'Bearer '+c.key};
const op=async o=>(await fetch(B+`/api/v1/projects/${c.id}/ops`,{method:'POST',headers:h,body:JSON.stringify(o)})).json();
const tl=await op({op:'list_templates',category:'restaurants'});
for(const n of process.argv.slice(2)){const t=tl.find(t=>t.name.toLowerCase().startsWith(n.toLowerCase()));const r=await op({op:'list_template_sections',templateId:t.id});console.log('##',t.name,t.id,'\n'+r.parts.map(x=>x.index+' '+x.name+' ['+x.kind+','+x.nodes+']').join('\n'))}
