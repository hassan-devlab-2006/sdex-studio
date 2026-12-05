const B='https://sdex-studio.vercel.app';const tid=process.argv[2],depth=+process.argv[3]||5;
const c=await (await fetch(B+'/api/v1/projects',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:'x'})})).json();
const h={'content-type':'application/json',authorization:'Bearer '+c.key};
await fetch(B+`/api/v1/projects/${c.id}/ops`,{method:'POST',headers:h,body:JSON.stringify({op:'use_template',templateId:tid})});
const f=await (await fetch(B+`/api/v1/projects/${c.id}`,{headers:h})).json();
const show=(n,d)=>{if(d>depth)return;const extra=[n.props.view&&'view='+n.props.view,n.props.go&&'go='+n.props.go].filter(Boolean).join(' ');console.log(' '.repeat(d*2)+n.type+'|'+n.name+'|'+(n.props.text||'').slice(0,40)+' '+extra+' ('+n.children.length+') '+n.id);n.children.forEach(x=>show(x,d+1))};show(f.ast,0);
