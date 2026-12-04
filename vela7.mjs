import {id, key} from './velalib.mjs';
const B='https://sdex-studio.vercel.app';
const f=await (await fetch(B+`/api/v1/projects/${id}`,{headers:{authorization:'Bearer '+key}})).json();
const walk=(n,path,d)=>{if(path.includes('App window')){const t=n.props?.text||n.text||'';console.log(' '.repeat(Math.min(d,20))+n.type+'|'+n.name+'|'+t.slice(0,60)+' '+n.id)}(n.children||[]).forEach(c=>walk(c,path+'/'+c.name,d+1))};
walk(f.ast,'root',0);
