const B=process.env.SDEX_BASE||'https://sdex-studio.vercel.app',id=process.env.SDEX_PROJECT||'',key=process.env.SDEX_KEY||'';
if(!id||!key){console.error('set SDEX_PROJECT (p_...) and SDEX_KEY (sdex_sk_...) in the environment; never paste keys into source');process.exit(1)}
const g=await (await fetch(B+`/api/v1/projects/${id}?outline=1`,{headers:{authorization:'Bearer '+key}})).json();
const show=(n,d)=>{if(d>3)return;console.log(' '.repeat(d*2)+n.type+'|'+n.name+'|'+(n.text||'')+'('+n.children.length+')');n.children.slice(0,14).forEach(x=>show(x,d+1))};show(g.outline,0);
const f=await (await fetch(B+`/api/v1/projects/${id}`,{headers:{authorization:'Bearer '+key}})).json();
const content=f.ast.children[2];console.log(content.children.map(s=>s.name+':'+JSON.stringify(s.props)).join('\n'));
