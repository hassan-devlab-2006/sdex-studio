import {op,batch,outline,kid,call,id,T} from './velalib.mjs';
import {SCREENS,NAVVIEW} from './vela-data.mjs';
let o=await outline();
const home=o.children.find(c=>c.name==='sessions screen');
const views=Object.keys(SCREENS).filter(v=>v!=='sessions');
await batch('duplicate x8',views.map(v=>({op:'duplicate_node',nodeId:home.id,view:v,newName:v+' screen'})));
o=await outline();
const ops=[];
for(const v of Object.keys(SCREENS)){
  const s=SCREENS[v];const sc=o.children.find(c=>c.name===v+' screen');const main=kid(sc,'Main'),side=kid(sc,'Sidebar');
  ops.push({op:'set_texts',nodeId:kid(main,'Page head').id,texts:[s.title,s.sub,s.action]});
  ops.push({op:'set_texts',nodeId:kid(main,'Stat cards').id,texts:s.stats.flat()});
  ops.push({op:'fill_rows',nodeId:kid(main,'Sessions table').id,head:s.head,rows:s.rows});
  ops.push({op:'set_texts',nodeId:kid(main,'Approval banner').id,texts:['⚠',...s.banner]});
  ops.push({op:'set_nav',nodeId:side.id,items:NAVVIEW,active:s.nav});
}
const out=[];
for(let i=0;i<ops.length;i+=45){const r=await batch('fill '+i,ops.slice(i,i+45));out.push(r.applied+'/'+(r.applied+r.failed),r.results.filter(x=>!x.ok).map(x=>x.index+':'+x.error).join(';'))}
console.log(out.join(' '));console.log(JSON.stringify(T));
