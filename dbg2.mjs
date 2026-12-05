const B=process.env.SDEX_BASE||'https://sdex-studio.vercel.app',id=process.env.SDEX_PROJECT||'',key=process.env.SDEX_KEY||'';
if(!id||!key){console.error('set SDEX_PROJECT (p_...) and SDEX_KEY (sdex_sk_...) in the environment; never paste keys into source');process.exit(1)}
const f=await (await fetch(B+`/api/v1/projects/${id}`,{headers:{authorization:'Bearer '+key}})).json();
const find=(n,path)=>{path=[...path,n.name];if(/^n_mx6b5/.test(n.id))console.log(n.id,path.slice(-3).join(' > '));n.children.forEach(c=>find(c,path))};find(f.ast,[]);
console.log(f.ast.children.map(c=>c.name+'('+c.children.length+')').join(','));
const hits=[];const w=(n,p)=>{p=[...p,n.name];if(typeof n.props.text==='string'&&/locations|reserve|about nile/i.test(n.props.text))hits.push(p.slice(-4).join(' > ')+' = '+n.props.text.slice(0,30));n.children.forEach(c=>w(c,p))};w(f.ast,[]);console.log(hits.slice(0,10).join('\n'));
