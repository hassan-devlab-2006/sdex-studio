const B='https://sdex-studio.vercel.app';
const c=await (await fetch(B+'/api/v1/projects',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'x'})})).json();
const h={'content-type':'application/json',authorization:'Bearer '+c.key};
const op=async o=>(await fetch(B+`/api/v1/projects/${c.id}/ops`,{method:'POST',headers:h,body:JSON.stringify(o)})).json();
const tl=await op({op:'list_templates',category:'restaurants'});
await op({op:'use_template',templateId:tl.find(t=>/barbeque/i.test(t.name)).id});
const e=await (await fetch(B+`/api/v1/projects/${c.id}/export`,{headers:h})).json();
console.log('assets',e.assets.length,e.assets.reduce((a,x)=>a+x.content.length,0)/1024|0,'KB; files',e.files.length,JSON.stringify(e.files).length/1024|0,'KB');
console.log(e.files.map(f=>f.path+':'+(f.content.length/1024|0)).sort((a,b)=>b.split(':')[1]-a.split(':')[1]).slice(0,6).join(' '));
