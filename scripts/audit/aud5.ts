import { TEMPLATE_CATALOG } from "../../src/lib/ast/templates/catalog";
import { buildCatalogTemplate as req } from "../../src/lib/ast/templates/loaders";
const act=(p:any)=>p.go||p.toggle||p.set||p.sendFeed||p.chat||p.href||p.bind||p.search||p.searchKey||p.feed||p.view;
const only=process.argv[2];
for(const t of TEMPLATE_CATALOG){ if(!["agents","ai"].includes(t.category))continue;
  const root:any=(await req(t.id))!;let views=0,wired=0,cand:string[]=[];let hist=0;
  const w=(n:any,anc:boolean,inView:boolean)=>{const p=n.props||{};const a=anc||!!act(p);if(p.view)views++;
    const kids=n.children||[];
    // clickable-looking: Row/Box/Stack with 1-2 short text kids or Icon alone in a Row, or Text short in sidebar
    const txt=(n.type==="Text"&&p.text&&p.text.length<=26&&!kids.length);
    const rowBtn=(n.type==="Row"&&kids.length<=3&&kids.some((c:any)=>c.type==="Icon"));
    if((txt||rowBtn)&&!a){cand.push((p.text||n.name||"").slice(0,20))}
    if(a&&(txt||rowBtn))wired++;
    kids.forEach((c:any)=>w(c,a,inView||!!p.view))};
  w(root,false,false);
  console.log(t.id.padEnd(24),"views",String(views).padStart(2),"wired",String(wired).padStart(3),"unwired-candidates",String(cand.length).padStart(3), only?cand.slice(0,40).join("|"):"");
}
