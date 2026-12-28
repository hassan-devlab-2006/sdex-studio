const B='https://sdex-studio.vercel.app';
const c=await (await fetch(B+'/api/v1/projects',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'x'})})).json();
const h={'content-type':'application/json',authorization:'Bearer '+c.key};
const op=async o=>(await fetch(B+`/api/v1/projects/${c.id}/ops`,{method:'POST',headers:h,body:JSON.stringify(o)})).json();
for(const id of process.argv.slice(2)){const r=await op({op:'list_template_sections',templateId:id});console.log('##',id,'\n'+(r.parts||[r]).map(x=>x.index+' '+x.name+' ['+x.kind[0]+x.nodes+']').join(' | '))}
