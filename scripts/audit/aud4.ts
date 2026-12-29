import { TEMPLATE_CATALOG } from "../../src/lib/ast/templates/catalog";
import { buildCatalogTemplate as req } from "../../src/lib/ast/templates/loaders";
const act=(p:any)=>p.go||p.toggle||p.set||p.sendFeed||p.chat||p.href||p.bind||p.search||p.searchKey;
let tot=0;
for(const t of TEMPLATE_CATALOG){
  const root:any=(await req(t.id))!;let btn=0,dead=0,inputs=0,pages=0,deadL:string[]=[];
  const w=(n:any,anc:boolean)=>{const a=anc||!!act(n.props||{});
    if(n.type==="Page")pages++;
    if(n.type==="Button"||n.type==="Input"||n.type==="Textarea"){ if(n.type==="Button"){btn++;if(!a){dead++;if(deadL.length<5)deadL.push((n.props.text||n.name||"").slice(0,18))}} else inputs++}
    (n.children||[]).forEach((c:any)=>w(c,a))};
  w(root,false);
  console.log(t.id.padEnd(26),t.category.padEnd(11),"btn",String(btn).padStart(3),"dead",String(dead).padStart(3),"in",inputs, deadL.join("|"));
}
