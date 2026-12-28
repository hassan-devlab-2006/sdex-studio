import {op,batch,outline,id,T} from './velalib.mjs';
let o=await outline();
const links={'Overview':'landing','Pricing':'pricing','Docs':'landing','Log in':'login','Open dashboard':'sessions','Open the dashboard':'sessions','See pricing':'pricing','Get started':'login','Start a trial':'login','Contact us':'login','Vela':'landing'};
const ops=[];
const walk=(n,fn)=>{fn(n);n.children.forEach(c=>walk(c,fn))};
for(const nm of ['landing screen','pricing screen']){const s=o.children.find(c=>c.name===nm);walk(s,n=>{if(n.type==='Text'&&links[n.text])ops.push({op:'patch_node',nodeId:n.id,props:{go:links[n.text]}})})}
const lg=o.children.find(c=>c.name==='login screen');walk(lg,n=>{if(n.type==='Text'&&n.text==='Log in')ops.push({op:'patch_node',nodeId:n.id,props:{go:'sessions'}});if(n.type==='Text'&&n.text==='Back')ops.push({op:'patch_node',nodeId:n.id,props:{go:'landing'}})});
const land=o.children.find(c=>c.name==='landing screen');
ops.push({op:'add_template_section',templateId:'ref_codex_web',section:'home/App window',intoScreen:'landing',parentId:land.id,index:2});
const r=await batch('wire',ops);console.log(r.applied,r.failed,JSON.stringify(r.results.filter(x=>!x.ok)).slice(0,400));
const th=await op('retheme',{op:'retheme',bg:'#0F1117',text:'#E8EBF3',accent:'#4D6BFE'});console.log(JSON.stringify(th));
console.log(JSON.stringify(T));
