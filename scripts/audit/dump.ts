import { TEMPLATE_CATALOG } from "../../src/lib/ast/templates/catalog";
import { buildCatalogTemplate as req } from "../../src/lib/ast/templates/loaders";
const t=TEMPLATE_CATALOG.find(x=>x.id===process.argv[2])!;const root:any=(await req(t.id))!;
const maxd=+process.argv[3]||6;
const w=(n:any,d:number)=>{if(d>maxd)return;const p=n.props||{};const keys=Object.keys(p).filter(k=>!["text"].includes(k)).map(k=>k+"="+String(p[k]).slice(0,14)).join(" ");console.log("  ".repeat(d)+n.type+" ["+(n.name||"")+"] "+(p.text?JSON.stringify(String(p.text).slice(0,30)):"")+" "+keys);(n.children||[]).forEach((c:any)=>w(c,d+1))};
w(root,0);
